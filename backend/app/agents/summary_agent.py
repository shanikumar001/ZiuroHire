"""
RESUME SUMMARIZATION AGENT
===========================

Generates professional summaries, strengths, weaknesses, and assessments.
"""

import json
import logging

from langchain_core.prompts import ChatPromptTemplate

from app.prompts.resume_summary_prompt import RESUME_SUMMARY_PROMPT
from app.services.groq_service import GroqService

logger = logging.getLogger("ZiuroHire.SummaryAgent")


class SummaryAgent:
    """Generates comprehensive resume summaries."""

    def __init__(self, groq_service: GroqService):
        self.groq_service = groq_service
        logger.info("SummaryAgent initialized")

    def summarize(self, resume_data: dict) -> dict:
        """Generate a professional summary from parsed resume data."""
        try:
            skills_str = ", ".join([
                s.get("name", s) if isinstance(s, dict) else str(s)
                for s in resume_data.get("skills", [])
            ])[:2000]

            experience_str = "\n".join([
                f"- {e.get('title', '')} at {e.get('company', '')} ({e.get('duration', '')})"
                for e in resume_data.get("experience", [])
            ])[:3000]

            education_str = "\n".join([
                f"- {e.get('degree', '')} from {e.get('institution', '')}"
                for e in resume_data.get("education", [])
            ])[:1000]

            projects_str = "\n".join([
                f"- {p.get('name', '')}: {p.get('description', '')}"
                for p in resume_data.get("projects", [])
            ])[:2000]

            certs_str = ", ".join([
                c.get("name", c) if isinstance(c, dict) else str(c)
                for c in resume_data.get("certifications", [])
            ])[:1000]

            achievements_str = "\n".join([
                f"- {a.get('description', a) if isinstance(a, dict) else str(a)}"
                for a in resume_data.get("achievements", [])
            ])[:1000]

            leadership_str = ", ".join(resume_data.get("leadership", []))[:1000]

            prompt_text = RESUME_SUMMARY_PROMPT.format(
                name=resume_data.get("name", "Unknown"),
                experience_years=resume_data.get("total_experience_years", "Unknown"),
                skills=skills_str,
                experience=experience_str,
                education=education_str,
                projects=projects_str,
                certifications=certs_str,
                achievements=achievements_str,
                leadership=leadership_str,
            )

            prompt = ChatPromptTemplate.from_messages([
                ("human", prompt_text),
            ], template_format="mustache")
            response = self.groq_service._invoke_llm(prompt, [], prompt_text[:200])
            return self._extract_json(response)

        except Exception as e:
            logger.error("Summary generation failed: %s", e)
            return {
                "professional_summary": "Summary generation failed. Please try again.",
                "strengths": [],
                "weaknesses": [],
                "career_highlights": [],
                "growth_potential": "",
                "leadership_summary": "",
                "technical_summary": "",
                "communication_summary": "",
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
