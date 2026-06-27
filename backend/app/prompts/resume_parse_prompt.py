"""
RESUME PARSE PROMPT
===================
Prompt template for extracting structured data from raw resume text.
"""

RESUME_PARSE_PROMPT = """You are an expert resume parser. Extract structured data from the following resume text.

Return a valid JSON object with exactly these fields:
{{
  "name": "Full name",
  "email": "email or null",
  "phone": "phone or null",
  "location": "city/state/country or null",
  "linkedin": "LinkedIn URL or null",
  "github": "GitHub URL or null",
  "portfolio": "portfolio URL or null",
  "summary": "Professional summary in 2-3 sentences",
  "total_experience_years": number or null,
  "skills": [
    {{"name": "Skill Name", "proficiency": "Expert/Intermediate/Beginner or null", "years": number or null}}
  ],
  "experience": [
    {{
      "title": "Job Title",
      "company": "Company Name",
      "location": "Location or null",
      "start_date": "Start date or null",
      "end_date": "End date or Present",
      "duration": "Duration or null",
      "description": "Role description",
      "highlights": ["Key achievement 1", "Key achievement 2"]
    }}
  ],
  "education": [
    {{
      "degree": "Degree Name",
      "institution": "University Name",
      "location": "Location or null",
      "year": "Graduation year or null",
      "gpa": "GPA or null",
      "field_of_study": "Field or null"
    }}
  ],
  "projects": [
    {{
      "name": "Project Name",
      "description": "Description",
      "technologies": ["Tech1", "Tech2"],
      "url": "URL or null"
    }}
  ],
  "certifications": [
    {{"name": "Cert Name", "issuer": "Issuer or null", "date": "Date or null", "expiry": "Expiry or null"}}
  ],
  "achievements": [
    {{"description": "Achievement description", "category": "Award/Recognition/Metric or null"}}
  ],
  "leadership": ["Leadership role or experience 1", "Leadership role 2"],
  "languages": ["English", "Hindi"]
}}

IMPORTANT:
- Extract ALL information from the resume. Do not skip any section.
- If a field is not found in the resume, use null or empty array.
- For skills, try to detect proficiency from context clues.
- For experience years, calculate from work experience dates if not stated.
- Return ONLY valid JSON. No markdown, no explanation, no code blocks.

RESUME TEXT:
{resume_text}"""
