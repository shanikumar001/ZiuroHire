"""
INTERVIEW QUESTIONS PROMPT
==========================
Prompt template for generating personalized interview questions.
"""

INTERVIEW_QUESTIONS_PROMPT = """You are a senior technical interviewer. Generate personalized interview questions for the following candidate.

{jd_context}

Return a valid JSON object with exactly these fields:
{{
  "technical": [
    {{"question": "Technical question text", "difficulty": "Easy/Medium/Hard", "context": "Why this question is relevant"}},
    ... (generate 5-7 questions)
  ],
  "behavioral": [
    {{"question": "Behavioral question text", "difficulty": "Easy/Medium/Hard", "context": "What this assesses"}},
    ... (generate 4-5 questions)
  ],
  "coding": [
    {{"question": "Coding challenge or problem", "difficulty": "Easy/Medium/Hard", "context": "Skills being tested"}},
    ... (generate 3-4 questions)
  ],
  "system_design": [
    {{"question": "System design question", "difficulty": "Medium/Hard", "context": "Architecture concepts tested"}},
    ... (generate 2-3 questions)
  ],
  "hr": [
    {{"question": "HR/culture fit question", "difficulty": "Easy/Medium", "context": "What this reveals"}},
    ... (generate 3-4 questions)
  ]
}}

IMPORTANT:
- Questions MUST be personalized based on the candidate's actual experience and skills.
- Reference specific technologies, projects, or companies from their resume.
- If a JD is provided, align questions with job requirements.
- Vary difficulty levels within each category.
- Return ONLY valid JSON.

CANDIDATE PROFILE:
Name: {name}
Skills: {skills}
Experience: {experience}
Projects: {projects}
Education: {education}"""
