"""
CANDIDATE COMPARE PROMPT
=========================
Prompt template for comparing two candidates.
"""

CANDIDATE_COMPARE_PROMPT = """You are a senior hiring manager. Compare the following two candidates and provide a detailed analysis.

{jd_context}

Return a valid JSON object with exactly these fields:
{{
  "comparison_table": [
    {{"dimension": "Technical Skills", "candidate_a": "Assessment for A", "candidate_b": "Assessment for B", "winner": "A/B/Tie"}},
    {{"dimension": "Experience", "candidate_a": "Assessment for A", "candidate_b": "Assessment for B", "winner": "A/B/Tie"}},
    {{"dimension": "Education", "candidate_a": "Assessment for A", "candidate_b": "Assessment for B", "winner": "A/B/Tie"}},
    {{"dimension": "Projects", "candidate_a": "Assessment for A", "candidate_b": "Assessment for B", "winner": "A/B/Tie"}},
    {{"dimension": "Leadership", "candidate_a": "Assessment for A", "candidate_b": "Assessment for B", "winner": "A/B/Tie"}},
    {{"dimension": "Communication", "candidate_a": "Assessment for A", "candidate_b": "Assessment for B", "winner": "A/B/Tie"}},
    {{"dimension": "Culture Fit", "candidate_a": "Assessment for A", "candidate_b": "Assessment for B", "winner": "A/B/Tie"}}
  ],
  "skill_comparison": "Detailed skill comparison paragraph",
  "experience_comparison": "Detailed experience comparison paragraph",
  "education_comparison": "Detailed education comparison paragraph",
  "strength_comparison": "Comparison of key strengths",
  "weakness_comparison": "Comparison of key weaknesses",
  "hiring_recommendation": "Final recommendation: who to hire and why (2-3 sentences)",
  "radar_chart_data": [
    {{"category": "Technical Skills", "candidate_a_score": 0-100, "candidate_b_score": 0-100}},
    {{"category": "Experience", "candidate_a_score": 0-100, "candidate_b_score": 0-100}},
    {{"category": "Education", "candidate_a_score": 0-100, "candidate_b_score": 0-100}},
    {{"category": "Leadership", "candidate_a_score": 0-100, "candidate_b_score": 0-100}},
    {{"category": "Projects", "candidate_a_score": 0-100, "candidate_b_score": 0-100}},
    {{"category": "Communication", "candidate_a_score": 0-100, "candidate_b_score": 0-100}}
  ]
}}

IMPORTANT:
- Be fair and balanced in comparison.
- Base assessments only on evidence in the resumes.
- Provide specific, actionable reasoning.
- Return ONLY valid JSON.

CANDIDATE A:
Name: {name_a}
Skills: {skills_a}
Experience: {experience_a}
Education: {education_a}
Projects: {projects_a}

CANDIDATE B:
Name: {name_b}
Skills: {skills_b}
Experience: {experience_b}
Education: {education_b}
Projects: {projects_b}"""
