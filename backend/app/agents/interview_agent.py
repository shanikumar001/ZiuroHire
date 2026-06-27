"""
INTERVIEW QUESTION GENERATOR AGENT
====================================

Generates personalized interview questions based on resume and optional JD.
"""

import json
import logging

from langchain_core.prompts import ChatPromptTemplate

from app.prompts.interview_questions_prompt import INTERVIEW_QUESTIONS_PROMPT
from app.services.groq_service import GroqService

logger = logging.getLogger("ZiuroHire.InterviewAgent")


class InterviewAgent:
    """Generates categorized interview questions personalized to candidates."""

    def __init__(self, groq_service: GroqService):
        self.groq_service = groq_service
        logger.info("InterviewAgent initialized")

    def generate_questions(self, resume_data: dict, jd_data: dict = None) -> dict:
        """Generate personalized interview questions."""
        try:
            skills_str = ", ".join([
                s.get("name", s) if isinstance(s, dict) else str(s)
                for s in resume_data.get("skills", [])
            ])[:2000]

            experience_str = "\n".join([
                f"- {e.get('title', '')} at {e.get('company', '')} ({e.get('duration', '')}): {e.get('description', '')}"
                for e in resume_data.get("experience", [])
            ])[:3000]

            projects_str = "\n".join([
                f"- {p.get('name', '')}: {p.get('description', '')} (Tech: {', '.join(p.get('technologies', []))})"
                for p in resume_data.get("projects", [])
            ])[:2000]

            education_str = "\n".join([
                f"- {e.get('degree', '')} from {e.get('institution', '')}"
                for e in resume_data.get("education", [])
            ])[:1000]

            jd_context = ""
            if jd_data:
                jd_context = f"""
JOB DESCRIPTION:
Role: {jd_data.get('role', 'Not specified')}
Required Skills: {', '.join(jd_data.get('required_skills', []))}
Responsibilities: {', '.join(jd_data.get('responsibilities', [])[:5])}
Seniority: {jd_data.get('seniority', 'Not specified')}
"""

            prompt_text = INTERVIEW_QUESTIONS_PROMPT.format(
                name=resume_data.get("name", "the candidate"),
                skills=skills_str,
                experience=experience_str,
                projects=projects_str,
                education=education_str,
                jd_context=jd_context,
            )

            prompt = ChatPromptTemplate.from_messages([
                ("human", prompt_text),
            ], template_format="mustache")
            response = self.groq_service._invoke_llm(prompt, [], prompt_text[:200])
            return self._extract_json(response)

        except Exception as e:
            logger.error("Interview question generation failed: %s", e)
            return {
                "technical": [],
                "behavioral": [],
                "coding": [],
                "system_design": [],
                "hr": [],
            }

    def _extract_json(self, text: str) -> dict:
        cleaned = text.strip()
        if cleaned.startswith("```json"):
            cleaned = cleaned[7:]
        elif cleaned.startswith("```"):
            cleaned = cleaned[3:]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
        cleaned = cleaned.strip()
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            start = cleaned.find("{")
            end = cleaned.rfind("}") + 1
            if start >= 0 and end > start:
                try:
                    return json.loads(cleaned[start:end])
                except json.JSONDecodeError:
                    pass
            return {}
