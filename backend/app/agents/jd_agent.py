"""
JOB DESCRIPTION INTELLIGENCE AGENT
====================================

Parses job description text into structured data via LLM.
"""

import json
import logging

from langchain_core.prompts import ChatPromptTemplate

from app.prompts.jd_parse_prompt import JD_PARSE_PROMPT
from app.services.groq_service import GroqService

logger = logging.getLogger("ZiuroHire.JDAgent")


class JDAgent:
    """
    Job Description Intelligence Agent.
    Extracts structured data from raw JD text using the LLM.
    """

    def __init__(self, groq_service: GroqService):
        self.groq_service = groq_service
        logger.info("JDAgent initialized")

    def parse_jd(self, jd_text: str) -> dict:
        """Parse JD text into structured JSON data."""
        try:
            prompt_text = JD_PARSE_PROMPT.format(jd_text=jd_text[:15000])
            prompt = ChatPromptTemplate.from_messages([
                ("human", prompt_text),
            ], template_format="mustache")
            response = self.groq_service._invoke_llm(prompt, [], prompt_text[:200])
            parsed = self._extract_json(response)
            parsed["raw_text"] = jd_text
            return parsed
        except Exception as e:
            logger.error("Failed to parse JD: %s", e)
            return {
                "raw_text": jd_text,
                "role": "",
                "required_skills": [],
                "preferred_skills": [],
                "responsibilities": [],
                "soft_skills": [],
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
