"""
ATS RESUME CHECKER AGENT
=========================

Analyzes resume for ATS compatibility and generates improvement suggestions.
"""

import json
import logging

from langchain_core.prompts import ChatPromptTemplate

from app.prompts.ats_check_prompt import ATS_CHECK_PROMPT
from app.services.groq_service import GroqService

logger = logging.getLogger("ZiuroHire.ATSAgent")


class ATSAgent:
    """ATS compatibility checker using LLM analysis."""

    def __init__(self, groq_service: GroqService):
        self.groq_service = groq_service
        logger.info("ATSAgent initialized")

    def check_ats(self, resume_text: str, jd_text: str = None) -> dict:
        """
        Analyze resume for ATS compatibility.
        Returns ATSResult-compatible dict with score, issues, and suggestions.
        """
        try:
            jd_context = ""
            if jd_text:
                jd_context = f"JOB DESCRIPTION (check resume against these keywords):\n{jd_text[:5000]}"

            prompt_text = ATS_CHECK_PROMPT.format(
                resume_text=resume_text[:15000],
                jd_context=jd_context,
            )
            prompt = ChatPromptTemplate.from_messages([
                ("human", prompt_text),
            ], template_format="mustache")
            response = self.groq_service._invoke_llm(prompt, [], prompt_text[:200])
            result = self._extract_json(response)

            # Ensure score is numeric
            if "score" in result:
                try:
                    result["score"] = float(result["score"])
                except (ValueError, TypeError):
                    result["score"] = 50.0

            return result
        except Exception as e:
            logger.error("ATS check failed: %s", e)
            return {
                "score": 0.0,
                "missing_keywords": [],
                "formatting_issues": ["Analysis failed - please try again"],
                "resume_quality": "Unable to assess",
                "resume_completeness": "Unable to assess",
                "suggestions": ["Please retry the ATS check"],
                "improvement_recommendations": [],
            }

    def _extract_json(self, text: str) -> dict:
        """Extract JSON from LLM response."""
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
