"""
HIRING RECOMMENDATION AGENT
=============================

Generates final hiring recommendations with verdicts and reasoning.
"""

import json
import logging

from langchain_core.prompts import ChatPromptTemplate

from app.prompts.hiring_recommendation_prompt import HIRING_RECOMMENDATION_PROMPT
from app.services.groq_service import GroqService

logger = logging.getLogger("ZiuroHire.HiringRecommendationAgent")


class HiringRecommendationAgent:
    """Final hiring recommendation with verdict and detailed reasoning."""

    def __init__(self, groq_service: GroqService):
        self.groq_service = groq_service
        logger.info("HiringRecommendationAgent initialized")

    def recommend(self, resume_data: dict, jd_data: dict, skill_gap: dict = None) -> dict:
        """Generate hiring recommendation."""
        try:
            skills = ", ".join([
                s.get("name", s) if isinstance(s, dict) else str(s)
                for s in resume_data.get("skills", [])
            ])[:2000]

            edu = ", ".join([
                f"{e.get('degree', '')} from {e.get('institution', '')}"
                for e in resume_data.get("education", [])
            ])[:1000]

            matched = ", ".join(skill_gap.get("matched_skills", [])) if skill_gap else "N/A"
            missing = ", ".join(skill_gap.get("missing_skills", [])) if skill_gap else "N/A"
            match_pct = skill_gap.get("match_percentage", "N/A") if skill_gap else "N/A"

            prompt_text = HIRING_RECOMMENDATION_PROMPT.format(
                name=resume_data.get("name", "Unknown"),
                skills=skills,
                experience_years=resume_data.get("total_experience_years", "Unknown"),
                education=edu,
                role=jd_data.get("role", "Not specified"),
                required_skills=", ".join(jd_data.get("required_skills", [])),
                experience_required=jd_data.get("experience_required", "Not specified"),
                seniority=jd_data.get("seniority", "Not specified"),
                match_percentage=match_pct,
                matched_skills=matched,
                missing_skills=missing,
            )

            prompt = ChatPromptTemplate.from_messages([
                ("human", prompt_text),
            ], template_format="mustache")
            response = self.groq_service._invoke_llm(prompt, [], prompt_text[:200])
            return self._extract_json(response)

        except Exception as e:
            logger.error("Hiring recommendation failed: %s", e)
            return {
                "verdict": "Consider",
                "confidence": 0.0,
                "reasoning": "Recommendation generation failed. Please try again.",
                "key_strengths": [],
                "concerns": [],
                "interview_focus_areas": [],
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
