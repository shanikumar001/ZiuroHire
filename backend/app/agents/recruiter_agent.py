"""
RECRUITER AI ASSISTANT AGENT
==============================

Handles natural language candidate search.
"""

import json
import logging

from langchain_core.prompts import ChatPromptTemplate

from app.prompts.recruiter_search_prompt import RECRUITER_SEARCH_PROMPT
from app.services.groq_service import GroqService

logger = logging.getLogger("ZiuroHire.RecruiterAgent")


class RecruiterAgent:
    """Natural language candidate search using LLM reasoning."""

    def __init__(self, groq_service: GroqService):
        self.groq_service = groq_service
        logger.info("RecruiterAgent initialized")

    def search(self, query: str, candidates: list) -> dict:
        """Search candidates using natural language query."""
        try:
            # Build candidates summary for the prompt
            candidates_summary = ""
            for c in candidates:
                skills = ", ".join([
                    s.get("name", s) if isinstance(s, dict) else str(s)
                    for s in c.get("skills", [])
                ])[:300]
                exp = ", ".join([
                    f"{e.get('title', '')} at {e.get('company', '')}"
                    for e in c.get("experience", [])
                ])[:300]
                candidates_summary += f"""
ID: {c.get('id', '')}
Name: {c.get('name', 'Unknown')}
Skills: {skills}
Experience: {c.get('total_experience_years', 'Unknown')} years - {exp}
Education: {', '.join([e.get('degree', '') for e in c.get('education', [])])}
---
"""

            if not candidates_summary.strip():
                return {"results": []}

            prompt_text = RECRUITER_SEARCH_PROMPT.format(
                query=query,
                candidates_summary=candidates_summary[:10000],
            )

            prompt = ChatPromptTemplate.from_messages([
                ("human", prompt_text),
            ], template_format="mustache")
            response = self.groq_service._invoke_llm(prompt, [], prompt_text[:200])
            return self._extract_json(response)

        except Exception as e:
            logger.error("Recruiter search failed: %s", e)
            return {"results": []}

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
            return {"results": []}
