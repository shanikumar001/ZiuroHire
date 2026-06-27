"""
JD PARSE PROMPT
===============
Prompt template for extracting structured data from job description text.
"""

JD_PARSE_PROMPT = """You are an expert job description analyzer. Extract structured data from the following job description.

Return a valid JSON object with exactly these fields:
{{
  "role": "Job title/role",
  "company": "Company name or null",
  "location": "Location or null",
  "experience_required": "e.g. 3-5 years or null",
  "seniority": "Senior/Mid/Junior/Lead/Principal or null",
  "required_skills": ["Skill 1", "Skill 2"],
  "preferred_skills": ["Nice-to-have Skill 1"],
  "responsibilities": ["Responsibility 1", "Responsibility 2"],
  "education_required": "e.g. Bachelor's in CS or null",
  "soft_skills": ["Communication", "Leadership"],
  "industry": "Industry or null",
  "salary_range": "Salary range or null",
  "job_type": "Full-time/Part-time/Contract or null"
}}

IMPORTANT:
- Distinguish between required and preferred/nice-to-have skills.
- Extract all responsibilities mentioned.
- If a field is not found, use null or empty array.
- Return ONLY valid JSON. No markdown, no explanation.

JOB DESCRIPTION TEXT:
{jd_text}"""
