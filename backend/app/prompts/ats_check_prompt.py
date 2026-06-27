"""
ATS CHECK PROMPT
================
Prompt template for ATS compatibility analysis.
"""

ATS_CHECK_PROMPT = """You are an expert ATS (Applicant Tracking System) analyst. Analyze the following resume for ATS compatibility.

{jd_context}

Return a valid JSON object with exactly these fields:
{{
  "score": number (0-100, where 100 is perfectly ATS-optimized),
  "missing_keywords": ["keyword1", "keyword2"],
  "formatting_issues": ["issue1", "issue2"],
  "resume_quality": "Excellent/Good/Average/Poor - brief explanation",
  "resume_completeness": "Complete/Mostly Complete/Incomplete - brief explanation",
  "suggestions": ["actionable suggestion 1", "actionable suggestion 2"],
  "improvement_recommendations": ["detailed recommendation 1", "detailed recommendation 2"]
}}

ATS SCORING CRITERIA:
1. Keyword Optimization (30 points): Does the resume contain relevant industry keywords?
2. Formatting (20 points): Is the formatting ATS-friendly (no tables, images, headers/footers)?
3. Section Structure (15 points): Are standard sections present (Experience, Education, Skills)?
4. Content Quality (15 points): Are achievements quantified? Are descriptions clear?
5. Completeness (10 points): Are all essential fields present (contact, experience, education)?
6. Length & Readability (10 points): Appropriate length, clear language, no jargon overload?

IMPORTANT:
- Be specific about missing keywords (especially if a JD is provided).
- Point out exact formatting problems (e.g. "Uses tables which ATS cannot parse").
- Give actionable, specific suggestions.
- Return ONLY valid JSON.

RESUME TEXT:
{resume_text}"""
