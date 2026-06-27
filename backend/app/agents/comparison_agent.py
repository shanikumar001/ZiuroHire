"""
CANDIDATE COMPARISON AGENT
============================

Compares two candidates side-by-side with radar chart data.
"""

import json
import logging

from langchain_core.prompts import ChatPromptTemplate

from app.prompts.candidate_compare_prompt import CANDIDATE_COMPARE_PROMPT
from app.services.groq_service import GroqService

logger = logging.getLogger("ZiuroHire.ComparisonAgent")


class ComparisonAgent:
    """Compares two candidates and generates detailed analysis."""

    def __init__(self, groq_service: GroqService):
        self.groq_service = groq_service
        logger.info("ComparisonAgent initialized")

    def compare(self, resume_a: dict, resume_b: dict, jd_data: dict = None) -> dict:
        """Compare two candidates and return structured comparison."""
        try:
            def _fmt_skills(r):
                return ", ".join([
                    s.get("name", s) if isinstance(s, dict) else str(s)
                    for s in r.get("skills", [])
                ])[:1500]

            def _fmt_exp(r):
                return "\n".join([
                    f"- {e.get('title', '')} at {e.get('company', '')}"
                    for e in r.get("experience", [])
                ])[:1500]

            def _fmt_edu(r):
                return "\n".join([
                    f"- {e.get('degree', '')} from {e.get('institution', '')}"
                    for e in r.get("education", [])
                ])[:800]

            def _fmt_proj(r):
                return "\n".join([
                    f"- {p.get('name', '')}: {p.get('description', '')}"
                    for p in r.get("projects", [])
                ])[:1500]

            jd_context = ""
            if jd_data:
                jd_context = f"JOB: {jd_data.get('role', '')} requiring {', '.join(jd_data.get('required_skills', []))}"

            prompt_text = CANDIDATE_COMPARE_PROMPT.format(
                name_a=resume_a.get("name", "Candidate A"),
                skills_a=_fmt_skills(resume_a),
                experience_a=_fmt_exp(resume_a),
                education_a=_fmt_edu(resume_a),
                projects_a=_fmt_proj(resume_a),
                name_b=resume_b.get("name", "Candidate B"),
                skills_b=_fmt_skills(resume_b),
                experience_b=_fmt_exp(resume_b),
                education_b=_fmt_edu(resume_b),
                projects_b=_fmt_proj(resume_b),
                jd_context=jd_context,
            )

            prompt = ChatPromptTemplate.from_messages([
                ("human", prompt_text),
            ], template_format="mustache")
            response = self.groq_service._invoke_llm(prompt, [], prompt_text[:200])
            result = self._extract_json(response)
            if not isinstance(result, dict):
                result = {}

            # Clean and sanitize keys to prevent validation errors on Pydantic models
            result["candidate_a_name"] = str(resume_a.get("name") or "Candidate A")
            result["candidate_b_name"] = str(resume_b.get("name") or "Candidate B")
            result["resume_a_id"] = str(resume_a.get("id") or "")
            result["resume_b_id"] = str(resume_b.get("id") or "")

            for field in ["skill_comparison", "experience_comparison", "education_comparison", "strength_comparison", "weakness_comparison", "hiring_recommendation"]:
                result[field] = str(result.get(field) or "")

            # comparison_table
            comp_table = result.get("comparison_table")
            if not isinstance(comp_table, list):
                result["comparison_table"] = []
            else:
                cleaned_table = []
                for item in comp_table:
                    if isinstance(item, dict):
                        cleaned_table.append({
                            "dimension": str(item.get("dimension") or ""),
                            "candidate_a_value": str(item.get("candidate_a_value") or ""),
                            "candidate_b_value": str(item.get("candidate_b_value") or ""),
                            "verdict": str(item.get("verdict") or "Even")
                        })
                result["comparison_table"] = cleaned_table

            # radar_chart_data
            radar_data = result.get("radar_chart_data")
            if not isinstance(radar_data, list):
                result["radar_chart_data"] = []
            else:
                cleaned_radar = []
                for item in radar_data:
                    if isinstance(item, dict):
                        try:
                            a_score = float(item.get("candidate_a_score") or 0.0)
                        except (ValueError, TypeError):
                            a_score = 0.0
                        try:
                            b_score = float(item.get("candidate_b_score") or 0.0)
                        except (ValueError, TypeError):
                            b_score = 0.0
                        cleaned_radar.append({
                            "category": str(item.get("category") or ""),
                            "candidate_a_score": a_score,
                            "candidate_b_score": b_score
                        })
                result["radar_chart_data"] = cleaned_radar

            return result

        except Exception as e:
            logger.error("Comparison failed: %s", e)
            return {
                "resume_a_id": str(resume_a.get("id") or ""),
                "resume_b_id": str(resume_b.get("id") or ""),
                "candidate_a_name": str(resume_a.get("name") or "Candidate A"),
                "candidate_b_name": str(resume_b.get("name") or "Candidate B"),
                "comparison_table": [],
                "skill_comparison": "Comparison failed",
                "experience_comparison": "",
                "education_comparison": "",
                "strength_comparison": "",
                "weakness_comparison": "",
                "hiring_recommendation": "Unable to generate recommendation: " + str(e),
                "radar_chart_data": [],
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
