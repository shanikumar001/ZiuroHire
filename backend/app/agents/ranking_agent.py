"""
CANDIDATE RANKING AGENT
========================

Ranks candidates against a job description using semantic similarity
and LLM-based multi-factor scoring.
"""

import json
import logging
from typing import List

from langchain_core.prompts import ChatPromptTemplate

from app.services.groq_service import GroqService

logger = logging.getLogger("ZiuroHire.RankingAgent")

RANKING_PROMPT = """You are a senior talent evaluator. Rank the following candidate against the job description.

JOB DESCRIPTION:
Role: {role}
Required Skills: {required_skills}
Experience Required: {experience_required}
Seniority: {seniority}
Responsibilities: {responsibilities}

CANDIDATE:
Name: {name}
Skills: {skills}
Experience: {experience_years} years
Experience Details: {experience}
Education: {education}
Projects: {projects}
Certifications: {certifications}
Leadership: {leadership}

Return a valid JSON object:
{{
  "overall_score": number (0-100),
  "factors": {{
    "skill_match": number (0-100),
    "experience_match": number (0-100),
    "project_similarity": number (0-100),
    "leadership": number (0-100),
    "certifications": number (0-100),
    "career_growth": number (0-100),
    "communication": number (0-100),
    "ai_confidence": number (0-100)
  }},
  "summary": "2-3 sentence assessment",
  "verdict": "Strong Hire" or "Hire" or "Consider" or "Reject"
}}

Return ONLY valid JSON. No markdown or explanation."""


class RankingAgent:
    """Ranks candidates against job descriptions with multi-factor scoring."""

    def __init__(self, groq_service: GroqService):
        self.groq_service = groq_service
        logger.info("RankingAgent initialized")

    def rank_candidate(self, resume_data: dict, jd_data: dict) -> dict:
        """Rank a single candidate against a job description."""
        try:
            skills_str = ", ".join([
                s.get("name", s) if isinstance(s, dict) else str(s)
                for s in resume_data.get("skills", [])
            ])[:2000]

            exp_str = "\n".join([
                f"- {e.get('title', '')} at {e.get('company', '')}: {e.get('description', '')}"
                for e in resume_data.get("experience", [])
            ])[:3000]

            edu_str = "\n".join([
                f"- {e.get('degree', '')} from {e.get('institution', '')}"
                for e in resume_data.get("education", [])
            ])[:1000]

            proj_str = "\n".join([
                f"- {p.get('name', '')}: {p.get('description', '')}"
                for p in resume_data.get("projects", [])
            ])[:1500]

            certs = ", ".join([
                c.get("name", c) if isinstance(c, dict) else str(c)
                for c in resume_data.get("certifications", [])
            ])[:500]

            leadership = ", ".join(resume_data.get("leadership", []))[:500]

            prompt_text = RANKING_PROMPT.format(
                role=jd_data.get("role", "Not specified"),
                required_skills=", ".join(jd_data.get("required_skills", [])),
                experience_required=jd_data.get("experience_required", "Not specified"),
                seniority=jd_data.get("seniority", "Not specified"),
                responsibilities="\n".join(jd_data.get("responsibilities", [])[:5]),
                name=resume_data.get("name", "Unknown"),
                skills=skills_str,
                experience_years=resume_data.get("total_experience_years", "Unknown"),
                experience=exp_str,
                education=edu_str,
                projects=proj_str,
                certifications=certs,
                leadership=leadership,
            )

            prompt = ChatPromptTemplate.from_messages([
                ("human", prompt_text),
            ], template_format="mustache")
            response = self.groq_service._invoke_llm(prompt, [], prompt_text[:200])
            result = self._extract_json(response)
            if not isinstance(result, dict):
                result = {}

            # Clean and sanitize keys to prevent validation errors on Pydantic models
            result["resume_id"] = str(resume_data.get("id") or "")
            result["candidate_name"] = str(resume_data.get("name") or "Unknown")

            # overall_score
            raw_score = result.get("overall_score")
            try:
                result["overall_score"] = float(raw_score) if raw_score is not None else 0.0
            except (ValueError, TypeError):
                result["overall_score"] = 0.0

            # summary
            result["summary"] = str(result.get("summary") or "")

            # verdict
            verdict_val = result.get("verdict")
            if verdict_val not in ["Strong Hire", "Hire", "Consider", "Reject"]:
                result["verdict"] = "Consider"
            else:
                result["verdict"] = verdict_val

            # factors
            factors = result.get("factors")
            if not isinstance(factors, dict):
                factors = {}
            
            cleaned_factors = {}
            for field in [
                "skill_match", "experience_match", "project_similarity",
                "leadership", "certifications", "career_growth",
                "communication", "ai_confidence"
            ]:
                f_val = factors.get(field)
                try:
                    cleaned_factors[field] = float(f_val) if f_val is not None else 0.0
                except (ValueError, TypeError):
                    cleaned_factors[field] = 0.0

            result["factors"] = cleaned_factors
            return result

        except Exception as e:
            logger.error("Ranking failed: %s", e)
            return {
                "resume_id": str(resume_data.get("id") or ""),
                "candidate_name": str(resume_data.get("name") or "Unknown"),
                "overall_score": 0.0,
                "factors": {
                    "skill_match": 0.0,
                    "experience_match": 0.0,
                    "project_similarity": 0.0,
                    "leadership": 0.0,
                    "certifications": 0.0,
                    "career_growth": 0.0,
                    "communication": 0.0,
                    "ai_confidence": 0.0
                },
                "summary": "Ranking failed. Please try again.",
                "verdict": "Consider",
            }

    def rank_candidates(self, resumes: List[dict], jd_data: dict) -> List[dict]:
        """Rank multiple candidates and sort by score."""
        rankings = []
        for resume in resumes:
            ranking = self.rank_candidate(resume, jd_data)
            rankings.append(ranking)

        # Sort by overall_score descending
        rankings.sort(key=lambda r: r.get("overall_score", 0), reverse=True)

        # Assign ranks
        for i, r in enumerate(rankings):
            r["rank"] = i + 1

        return rankings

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
