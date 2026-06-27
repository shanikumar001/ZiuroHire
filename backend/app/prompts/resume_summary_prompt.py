"""
RESUME SUMMARY PROMPT
=====================
Prompt template for generating professional resume summaries.
"""

RESUME_SUMMARY_PROMPT = """You are a senior talent evaluator. Generate a comprehensive professional summary for the following candidate.

Return a valid JSON object with exactly these fields:
{{
  "professional_summary": "A compelling 3-4 sentence professional summary highlighting the candidate's key value proposition",
  "strengths": ["Strength 1 with brief explanation", "Strength 2", "Strength 3", "Strength 4", "Strength 5"],
  "weaknesses": ["Area for improvement 1", "Area for improvement 2", "Area for improvement 3"],
  "career_highlights": ["Most impressive achievement 1", "Notable accomplishment 2", "Key milestone 3"],
  "growth_potential": "Assessment of the candidate's growth trajectory and future potential (2-3 sentences)",
  "leadership_summary": "Assessment of leadership capabilities and evidence (2-3 sentences, or 'No leadership experience detected' if none)",
  "technical_summary": "Summary of technical capabilities, depth, and breadth (2-3 sentences)",
  "communication_summary": "Assessment of communication skills based on resume wZiuroHireng quality, presentation, and any evidence (2-3 sentences)"
}}

IMPORTANT:
- Be balanced and honest - note both strengths and areas for improvement.
- Base assessments only on evidence in the resume, don't invent information.
- Be specific and actionable in weakness identification.
- Return ONLY valid JSON.

RESUME DATA:
Name: {name}
Experience: {experience_years} years
Skills: {skills}
Experience History: {experience}
Education: {education}
Projects: {projects}
Certifications: {certifications}
Achievements: {achievements}
Leadership: {leadership}"""
