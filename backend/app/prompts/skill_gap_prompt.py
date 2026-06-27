"""
SKILL GAP PROMPT
================
Prompt template for skill gap analysis between resume and job description.
"""

SKILL_GAP_PROMPT = """You are a career development expert. Analyze the skill gap between the following candidate and job description.

Return a valid JSON object with exactly these fields:
{{
  "matched_skills": ["Skill that both resume and JD have 1", "Matched skill 2"],
  "missing_skills": ["Required skill candidate lacks 1", "Missing skill 2"],
  "recommended_skills": ["Additional skill that would strengthen candidacy 1", "Recommended skill 2"],
  "learning_roadmap": [
    "Step 1: Learn X (estimated 2 weeks) - recommended resource",
    "Step 2: Practice Y (estimated 1 month) - recommended approach",
    "Step 3: Get certified in Z (estimated 2 months) - certification details"
  ],
  "match_percentage": number (0-100)
}}

IMPORTANT:
- Be thorough in identifying ALL matched and missing skills.
- Include both technical and soft skills in analysis.
- Learning roadmap should be practical and time-estimated.
- Match percentage should reflect overall fit, not just skill count.
- Return ONLY valid JSON.

CANDIDATE SKILLS: {resume_skills}
CANDIDATE EXPERIENCE: {resume_experience}

JOB REQUIRED SKILLS: {jd_required_skills}
JOB PREFERRED SKILLS: {jd_preferred_skills}
JOB RESPONSIBILITIES: {jd_responsibilities}"""
