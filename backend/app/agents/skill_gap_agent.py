"""
SKILL GAP ANALYSIS AGENT
==========================

Analyzes skill gaps between a candidate and job requirements.
"""

import json
import logging

from langchain_core.prompts import ChatPromptTemplate

from app.prompts.skill_gap_prompt import SKILL_GAP_PROMPT
from app.services.groq_service import GroqService

logger = logging.getLogger("ZiuroHire.SkillGapAgent")


class SkillGapAgent:
    """Skill gap analysis between resume and job description."""

    def __init__(self, groq_service: GroqService):
        self.groq_service = groq_service
        logger.info("SkillGapAgent initialized")

    def analyze(self, resume_data: dict, jd_data: dict) -> dict:
        """Analyze skill gaps and generate learning roadmap."""
        try:
            resume_skills = ", ".join([
                s.get("name", s) if isinstance(s, dict) else str(s)
                for s in resume_data.get("skills", [])
            ])[:2000]

            resume_experience = "\n".join([
                f"- {e.get('title', '')} at {e.get('company', '')}: {e.get('description', '')}"
                for e in resume_data.get("experience", [])
            ])[:3000]

            prompt_text = SKILL_GAP_PROMPT.format(
                resume_skills=resume_skills,
                resume_experience=resume_experience,
                jd_required_skills=", ".join(jd_data.get("required_skills", [])),
                jd_preferred_skills=", ".join(jd_data.get("preferred_skills", [])),
                jd_responsibilities="\n".join(jd_data.get("responsibilities", [])[:5]),
            )

            prompt = ChatPromptTemplate.from_messages([
                ("human", prompt_text),
            ], template_format="mustache")
            response = self.groq_service._invoke_llm(prompt, [], prompt_text[:200])
            result = self._extract_json(response)

            if "match_percentage" in result:
                try:
                    result["match_percentage"] = float(result["match_percentage"])
                except (ValueError, TypeError):
                    result["match_percentage"] = 0.0

            return result

        except Exception as e:
            logger.error("Skill gap analysis failed: %s", e)
            return {
                "matched_skills": [],
                "missing_skills": [],
                "recommended_skills": [],
                "learning_roadmap": [],
                "match_percentage": 0.0,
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
