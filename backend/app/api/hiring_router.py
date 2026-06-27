"""
HIRING INTELLIGENCE API ROUTER
================================

All hiring endpoints: resume upload/analyze/ATS, job analysis, candidate ranking,
comparison, interview questions, search, and analytics.

These are ADDITIVE endpoints. Existing /chat, /auth, /preferences endpoints are
not touched.

All hiring_store methods are now async (MongoDB-backed).
"""

import uuid
import logging
import asyncio
import datetime
from pathlib import Path
from typing import Optional, List

from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Header, BackgroundTasks

from app.schemas.hiring_schemas import (
    ResumeUploadResponse,
    ResumeAnalyzeRequest, ResumeAnalyzeResponse,
    ATSCheckRequest, ATSCheckResponse,
    JobAnalyzeRequest, JobAnalyzeResponse,
    CandidateRankRequest, CandidateRankResponse,
    CandidateCompareRequest, CandidateCompareResponse,
    InterviewQuestionsRequest, InterviewQuestionsResponse,
    SearchRequest, SearchResponse, SearchResultItem,
    AnalyticsResponse,
    ResumeCheckResponse,
    BulkUploadResponse, BulkCandidateResult,
    BulkUploadAsyncResponse, BulkJobStatusResponse, BulkCandidatesPaginatedResponse,
)

import json

def is_redrob_candidate(data: any) -> bool:
    if isinstance(data, dict):
        return "candidate_id" in data and "profile" in data
    return False

def map_redrob_candidate_to_resume_data(cand: dict) -> dict:
    profile = cand.get("profile") or {}
    
    # Skills mapping
    skills = []
    for s in cand.get("skills", []):
        if isinstance(s, dict):
            years_val = 0.0
            try:
                years_val = float(s.get("duration_months", 0)) / 12.0
            except (ValueError, TypeError):
                pass
            skills.append({
                "name": s.get("name", ""),
                "proficiency": str(s.get("proficiency", "intermediate")).capitalize(),
                "years": years_val
            })
        else:
            skills.append({
                "name": str(s),
                "proficiency": "Intermediate",
                "years": 0.0
            })

    # Experience mapping
    experience = []
    for exp in cand.get("career_history", []):
        if isinstance(exp, dict):
            try:
                months = int(exp.get("duration_months", 0))
            except (ValueError, TypeError):
                months = 0
            if months >= 12:
                years = months // 12
                rem_months = months % 12
                dur_str = f"{years} yr{'s' if years > 1 else ''}"
                if rem_months > 0:
                    dur_str += f" {rem_months} mo{'s' if rem_months > 1 else ''}"
            else:
                dur_str = f"{months} mo{'s' if months > 1 else ''}" if months > 0 else ""

            experience.append({
                "title": exp.get("title", ""),
                "company": exp.get("company", ""),
                "location": "",
                "start_date": exp.get("start_date", ""),
                "end_date": exp.get("end_date") or ("Present" if exp.get("is_current") else ""),
                "duration": dur_str,
                "description": exp.get("description", ""),
                "highlights": []
            })

    # Education mapping
    education = []
    for edu in cand.get("education", []):
        if isinstance(edu, dict):
            grade = edu.get("grade") or ""
            year_str = f"{edu.get('start_year')} - {edu.get('end_year')}" if edu.get("start_year") else ""
            education.append({
                "degree": edu.get("degree", ""),
                "institution": edu.get("institution", ""),
                "location": "",
                "year": year_str,
                "gpa": grade,
                "field_of_study": edu.get("field_of_study", "")
            })

    # Certifications mapping
    certifications = []
    for cert in cand.get("certifications", []):
        if isinstance(cert, dict):
            certifications.append({
                "name": cert.get("name", ""),
                "issuer": cert.get("issuer", ""),
                "date": str(cert.get("year", ""))
            })

    # Languages mapping
    languages = []
    for lang in cand.get("languages", []):
        if isinstance(lang, dict):
            languages.append(f"{lang.get('language', '')} ({lang.get('proficiency', '')})")
        else:
            languages.append(str(lang))

    # Construct mapped ResumeData structure
    mapped = {
        "id": cand.get("candidate_id", ""),
        "name": profile.get("anonymized_name") or cand.get("candidate_id") or "Unknown",
        "email": f"{str(profile.get('anonymized_name', 'candidate')).lower().replace(' ', '.')}@example.com",
        "phone": "+1-000-000-0000",
        "location": profile.get("location") or profile.get("country") or "",
        "summary": profile.get("summary") or profile.get("headline") or "",
        "total_experience_years": float(profile.get("years_of_experience") or 0.0),
        "skills": skills,
        "experience": experience,
        "education": education,
        "projects": [],
        "certifications": certifications,
        "achievements": [],
        "leadership": [],
        "languages": languages,
        "raw_text": json.dumps(cand)
    }
    return mapped

def format_candidate_as_text(cand: dict) -> str:
    parts = []
    parts.append(f"Name: {cand.get('name', 'Unknown')}")
    parts.append(f"Location: {cand.get('location', '')}")
    parts.append(f"Summary: {cand.get('summary', '')}")
    parts.append(f"Total Experience: {cand.get('total_experience_years', 0.0)} years")
    
    parts.append("\nSkills:")
    for s in cand.get("skills", []):
        parts.append(f"- {s.get('name')}: {s.get('proficiency')} ({s.get('years', 0):.1f} years)")
        
    parts.append("\nExperience History:")
    for exp in cand.get("experience", []):
        parts.append(f"- {exp.get('title')} at {exp.get('company')} ({exp.get('duration')}): {exp.get('description')}")
        
    parts.append("\nEducation:")
    for edu in cand.get("education", []):
        parts.append(f"- {edu.get('degree')} from {edu.get('institution')} ({edu.get('year')})")
        
    parts.append("\nCertifications:")
    for cert in cand.get("certifications", []):
        parts.append(f"- {cert.get('name')} from {cert.get('issuer')} ({cert.get('date')})")
        
    parts.append("\nLanguages:")
    for lang in cand.get("languages", []):
        parts.append(f"- {lang}")
        
    return "\n".join(parts)

def parse_redrob_json(file_bytes: bytes) -> List[dict]:
    """Parse JSON or JSONL containing Redrob candidate data, mapping it to ResumeData format."""
    try:
        content = file_bytes.decode("utf-8").strip()
    except UnicodeDecodeError:
        content = file_bytes.decode("latin-1").strip()

    candidates = []
    try:
        data = json.loads(content)
        if isinstance(data, list):
            for item in data:
                if is_redrob_candidate(item):
                    candidates.append(map_redrob_candidate_to_resume_data(item))
        elif isinstance(data, dict):
            if is_redrob_candidate(data):
                candidates.append(map_redrob_candidate_to_resume_data(data))
    except json.JSONDecodeError:
        for line in content.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                item = json.loads(line)
                if is_redrob_candidate(item):
                    candidates.append(map_redrob_candidate_to_resume_data(item))
            except json.JSONDecodeError:
                pass
    return candidates

logger = logging.getLogger("ZiuroHire.HiringAPI")

router = APIRouter(tags=["Hiring Intelligence"])

# These references are set by main.py during startup (same pattern as existing services).
hiring_store = None
user_service = None
resume_agent = None
jd_agent = None
ats_agent = None
summary_agent = None
interview_agent = None
comparison_agent = None
skill_gap_agent = None
ranking_agent = None
recruiter_agent = None
hiring_rec_agent = None

# In-memory jobs cache for zero-database-writes demo shortlists
DEMO_DATA_JOBS = {}

# Maximum file size (100 MB)
MAX_FILE_SIZE = 500 * 1024 * 1024
ALLOWED_EXTENSIONS = {
    # Documents
    ".pdf", ".docx", ".doc", ".xlsx", ".xls", ".csv", ".tsv", ".json", ".jsonl",
    # Images
    ".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".tiff",
    # Text formats
    ".txt", ".text", ".md", ".markdown", ".html", ".htm", ".xml", ".yaml", ".yml"
}
IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".tiff"}
MIME_MAP = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".bmp": "image/bmp",
    ".gif": "image/gif",
    ".tiff": "image/tiff",
}


def _check_service(service, name: str):
    """Raise 503 if a service isn't initialized."""
    if service is None:
        raise HTTPException(status_code=503, detail=f"{name} not initialized")


# ==============================================================================
# RESUME ENDPOINTS
# ==============================================================================

@router.post("/resume/upload", response_model=ResumeUploadResponse)
async def upload_resume(
    file: UploadFile = File(...),
    authorization: Optional[str] = Header(None)
):
    """
    Upload a PDF or DOCX resume. Extracts text, parses structured data via AI,
    and stores the result.
    """
    _check_service(resume_agent, "Resume agent")
    _check_service(hiring_store, "Hiring store")
    _check_service(user_service, "User service")

    # Validate file extension
    filename = file.filename or ""
    ext = ""
    if "." in filename:
        ext = "." + filename.rsplit(".", 1)[1].lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
        )

    # Check for authentication and get user ID
    user_id = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
        user = await user_service.get_user_by_token(token)
        if user:
            user_id = user.get("id")

    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Session expired or invalid token. Please log in again."
        )

    # Read file contents
    file_bytes = await file.read()
    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Maximum size is {MAX_FILE_SIZE // (1024*1024)}MB"
        )

    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    # Check if it is a Redrob JSON or JSONL file
    redrob_candidates = []
    if ext in {".json", ".jsonl"}:
        try:
            redrob_candidates = parse_redrob_json(file_bytes)
        except Exception as e:
            logger.warning("Failed to parse Redrob JSON in upload: %s", e)

    if redrob_candidates:
        first_resume_id = None
        first_structured_data = None
        for cand in redrob_candidates:
            resume_id = cand.get("id") or str(uuid.uuid4())
            cand["filename"] = filename
            await hiring_store.save_resume(resume_id, cand, user_id)
            if not first_resume_id:
                first_resume_id = resume_id
                first_structured_data = cand
                
        return ResumeUploadResponse(
            resume_id=first_resume_id,
            resume_data=first_structured_data,
        )

    # Determine if this is an image or document
    is_image = ext in IMAGE_EXTENSIONS

    # Extract text
    try:
        mime_type = MIME_MAP.get(ext, "text/plain") if is_image else ""
        raw_text = resume_agent.parse_file(file_bytes, ext, mime_type)
    except Exception as e:
        logger.error("Text extraction failed: %s", e)
        raise HTTPException(status_code=422, detail=f"Could not extract text from file: {str(e)}")

    # Parse structured data via AI
    try:
        structured_data = resume_agent.extract_structured_data(raw_text)
    except Exception as e:
        logger.error("AI parsing failed: %s", e)
        raise HTTPException(status_code=500, detail=f"AI parsing failed: {str(e)}")

    # Store in MongoDB
    resume_id = str(uuid.uuid4())
    structured_data["filename"] = filename
    await hiring_store.save_resume(resume_id, structured_data, user_id)

    # If image was uploaded, store it as base64 on the resume document
    if is_image:
        import base64
        mime_type = MIME_MAP.get(ext, "image/png")
        image_b64 = base64.b64encode(file_bytes).decode("utf-8")
        await hiring_store.update_resume_image(resume_id, image_b64, mime_type)
        structured_data["profile_image"] = image_b64
        structured_data["profile_image_mime"] = mime_type

    return ResumeUploadResponse(
        resume_id=resume_id,
        resume_data=structured_data,
    )


@router.post("/resume/analyze", response_model=ResumeAnalyzeResponse)
async def analyze_resume(request: ResumeAnalyzeRequest):
    """Full analysis of a stored resume — summary, strengths, weaknesses."""
    _check_service(summary_agent, "Summary agent")
    _check_service(hiring_store, "Hiring store")

    resume_data = await hiring_store.get_resume(request.resume_id)
    if not resume_data:
        raise HTTPException(status_code=404, detail="Resume not found")

    try:
        summary_data = summary_agent.summarize(resume_data)
        await hiring_store.log_activity("analysis", f"Analyzed: {resume_data.get('name', 'Unknown')}", request.resume_id)

        return ResumeAnalyzeResponse(
            resume_id=request.resume_id,
            resume_data=resume_data,
            summary=summary_data,
        )
    except Exception as e:
        logger.error("Resume analysis failed: %s", e)
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")


@router.post("/resume/ats", response_model=ATSCheckResponse)
async def check_ats(request: ATSCheckRequest):
    """ATS compatibility check for a stored resume."""
    _check_service(ats_agent, "ATS agent")
    _check_service(hiring_store, "Hiring store")

    resume_data = await hiring_store.get_resume(request.resume_id)
    if not resume_data:
        raise HTTPException(status_code=404, detail="Resume not found")

    jd_text = None
    if request.job_id:
        jd_data = await hiring_store.get_job(request.job_id)
        if jd_data:
            jd_text = jd_data.get("raw_text", "")

    try:
        ats_result = ats_agent.check_ats(resume_data.get("raw_text", ""), jd_text)
        ats_result["resume_id"] = request.resume_id

        # Store ATS score
        score = ats_result.get("score", 0.0)
        await hiring_store.save_ats_score(request.resume_id, score)
        await hiring_store.log_activity(
            "ats_check",
            f"ATS Check: {resume_data.get('name', 'Unknown')} — Score: {score}",
            request.resume_id
        )

        return ATSCheckResponse(resume_id=request.resume_id, ats_result=ats_result)
    except Exception as e:
        logger.error("ATS check failed: %s", e)
        raise HTTPException(status_code=500, detail=f"ATS check failed: {str(e)}")


# ==============================================================================
# JOB DESCRIPTION ENDPOINTS
# ==============================================================================

@router.post("/job/analyze", response_model=JobAnalyzeResponse)
async def analyze_job(
    request: JobAnalyzeRequest,
    authorization: Optional[str] = Header(None)
):
    """Analyze a job description — extract structured data."""
    _check_service(jd_agent, "JD agent")
    _check_service(hiring_store, "Hiring store")
    _check_service(user_service, "User service")

    # Check for authentication and get user ID
    user_id = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
        user = await user_service.get_user_by_token(token)
        if user:
            user_id = user.get("id")

    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Session expired or invalid token. Please log in again."
        )

    try:
        jd_data = jd_agent.parse_jd(request.text)
        job_id = str(uuid.uuid4())
        await hiring_store.save_job(job_id, jd_data, user_id)

        return JobAnalyzeResponse(job_id=job_id, job_data=jd_data)
    except Exception as e:
        logger.error("Job analysis failed: %s", e)
        raise HTTPException(status_code=500, detail=f"Job analysis failed: {str(e)}")


# ==============================================================================
# CANDIDATE RANKING ENDPOINTS
# ==============================================================================

@router.post("/candidate/rank", response_model=CandidateRankResponse)
async def rank_candidates(request: CandidateRankRequest):
    """Rank candidates against a job description."""
    _check_service(ranking_agent, "Ranking agent")
    _check_service(hiring_store, "Hiring store")

    jd_data = await hiring_store.get_job(request.job_id)
    if not jd_data:
        raise HTTPException(status_code=404, detail="Job not found")

    # Get resumes to rank
    if request.resume_ids:
        resumes = []
        for rid in request.resume_ids:
            r = await hiring_store.get_resume(rid)
            if r:
                resumes.append(r)
    else:
        resumes = await hiring_store.list_resumes()

    if not resumes:
        raise HTTPException(status_code=404, detail="No resumes found to rank")

    try:
        rankings = ranking_agent.rank_candidates(resumes, jd_data)
        await hiring_store.log_activity(
            "ranking",
            f"Ranked {len(rankings)} candidates for: {jd_data.get('role', 'Unknown')}",
        )

        return CandidateRankResponse(
            job_id=request.job_id,
            rankings=rankings,
            total_candidates=len(rankings),
        )
    except Exception as e:
        logger.error("Ranking failed: %s", e)
        raise HTTPException(status_code=500, detail=f"Ranking failed: {str(e)}")


# ==============================================================================
# CANDIDATE COMPARISON ENDPOINTS
# ==============================================================================

@router.post("/candidate/compare", response_model=CandidateCompareResponse)
async def compare_candidates(request: CandidateCompareRequest):
    """Compare two candidates side-by-side."""
    _check_service(comparison_agent, "Comparison agent")
    _check_service(hiring_store, "Hiring store")

    resume_a = await hiring_store.get_resume(request.resume_id_a)
    resume_b = await hiring_store.get_resume(request.resume_id_b)

    if not resume_a:
        raise HTTPException(status_code=404, detail=f"Resume A not found: {request.resume_id_a}")
    if not resume_b:
        raise HTTPException(status_code=404, detail=f"Resume B not found: {request.resume_id_b}")

    jd_data = None
    if request.job_id:
        jd_data = await hiring_store.get_job(request.job_id)

    try:
        comparison = comparison_agent.compare(resume_a, resume_b, jd_data)
        comparison["resume_a_id"] = request.resume_id_a
        comparison["resume_b_id"] = request.resume_id_b

        return CandidateCompareResponse(comparison=comparison)
    except Exception as e:
        logger.error("Comparison failed: %s", e)
        raise HTTPException(status_code=500, detail=f"Comparison failed: {str(e)}")


# ==============================================================================
# INTERVIEW QUESTION ENDPOINTS
# ==============================================================================

@router.post("/interview/questions", response_model=InterviewQuestionsResponse)
async def generate_interview_questions(request: InterviewQuestionsRequest):
    """Generate personalized interview questions."""
    _check_service(interview_agent, "Interview agent")
    _check_service(hiring_store, "Hiring store")

    resume_data = await hiring_store.get_resume(request.resume_id)
    if not resume_data:
        raise HTTPException(status_code=404, detail="Resume not found")

    jd_data = None
    if request.job_id:
        jd_data = await hiring_store.get_job(request.job_id)

    try:
        questions = interview_agent.generate_questions(resume_data, jd_data)
        questions["resume_id"] = request.resume_id
        questions["job_id"] = request.job_id

        await hiring_store.log_activity(
            "interview",
            f"Generated interview questions for: {resume_data.get('name', 'Unknown')}",
            request.resume_id,
        )

        return InterviewQuestionsResponse(questions=questions)
    except Exception as e:
        logger.error("Interview question generation failed: %s", e)
        raise HTTPException(status_code=500, detail=f"Question generation failed: {str(e)}")


# ==============================================================================
# SEARCH ENDPOINTS
# ==============================================================================

@router.post("/search", response_model=SearchResponse)
async def search_candidates(request: SearchRequest):
    """Natural language candidate search."""
    _check_service(recruiter_agent, "Recruiter agent")
    _check_service(hiring_store, "Hiring store")

    candidates = await hiring_store.list_resumes()
    if not candidates:
        return SearchResponse(query=request.query, results=[], total=0)

    try:
        result = recruiter_agent.search(request.query, candidates)
        results_list = result.get("results", [])

        # Clean results list to guarantee valid type structures
        cleaned_results = []
        for r in results_list:
            if not isinstance(r, dict):
                continue
            cleaned_item = {
                "resume_id": str(r.get("resume_id") or ""),
                "candidate_name": str(r.get("candidate_name") or "Unknown"),
                "match_score": float(r.get("match_score") or 0.0),
                "reason": str(r.get("reason") or ""),
                "skills_matched": [str(s) for s in r.get("skills_matched", []) if s is not None]
            }
            cleaned_results.append(cleaned_item)

        return SearchResponse(
            query=request.query,
            results=cleaned_results,
            total=len(cleaned_results),
        )
    except Exception as e:
        logger.error("Search failed: %s", e)
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")


# ==============================================================================
# ANALYTICS ENDPOINTS
# ==============================================================================

@router.get("/analytics", response_model=AnalyticsResponse)
async def get_analytics(
    personal: bool = True,
    authorization: Optional[str] = Header(None)
):
    """Get dashboard analytics data."""
    _check_service(hiring_store, "Hiring store")
    _check_service(user_service, "User service")

    user_id = None
    user_name = ""
    if personal:
        if authorization and authorization.startswith("Bearer "):
            token = authorization[7:]
            user = await user_service.get_user_by_token(token)
            if user:
                user_id = user.get("id")
                user_name = user.get("name", "")

        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Session expired or invalid token. Please log in again."
            )
    else:
        # For universal view, still resolve user name for display
        if authorization and authorization.startswith("Bearer "):
            token = authorization[7:]
            user = await user_service.get_user_by_token(token)
            if user:
                user_name = user.get("name", "")

    try:
        analytics = await hiring_store.get_analytics(user_id, user_name)
        return AnalyticsResponse(**analytics)
    except Exception as e:
        logger.error("Analytics failed: %s", e)
        raise HTTPException(status_code=500, detail=f"Analytics failed: {str(e)}")


# ==============================================================================
# COMPREHENSIVE RESUME CHECK (Workflow 1 — Job Seekers)
# ==============================================================================

@router.post("/resume/check", response_model=ResumeCheckResponse)
async def check_resume(
    file: UploadFile = File(...),
    jd_text: Optional[str] = Form(None),
    authorization: Optional[str] = Header(None),
):
    """
    Comprehensive resume analysis for job seekers.
    Chains: parse → ATS → summary. If JD text is provided, also runs
    skill gap analysis and hiring recommendation.
    The resume IS stored (so the user can view it later).
    """
    _check_service(resume_agent, "Resume agent")
    _check_service(ats_agent, "ATS agent")
    _check_service(summary_agent, "Summary agent")
    _check_service(hiring_store, "Hiring store")
    _check_service(user_service, "User service")

    # Validate file
    filename = file.filename or ""
    ext = ""
    if "." in filename:
        ext = "." + filename.rsplit(".", 1)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{ext}'.")

    file_bytes = await file.read()
    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File too large.")
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="File is empty.")

    # Auth
    user_id = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
        user = await user_service.get_user_by_token(token)
        if user:
            user_id = user.get("id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Session expired or invalid token.")

    # Check if it is a Redrob JSON or JSONL file
    redrob_candidates = []
    if ext in {".json", ".jsonl"}:
        try:
            redrob_candidates = parse_redrob_json(file_bytes)
        except Exception as e:
            logger.warning("Failed to parse Redrob JSON in check: %s", e)

    if redrob_candidates:
        cand = redrob_candidates[0]
        resume_id = cand.get("id") or str(uuid.uuid4())
        cand["filename"] = filename
        await hiring_store.save_resume(resume_id, cand, user_id)
        
        # Save other candidates to DB too
        for other_cand in redrob_candidates[1:]:
            other_id = other_cand.get("id") or str(uuid.uuid4())
            other_cand["filename"] = filename
            await hiring_store.save_resume(other_id, other_cand, user_id)
            
        raw_text = format_candidate_as_text(cand)
        structured_data = cand
    else:
        # 1. Parse resume
        is_image = ext in IMAGE_EXTENSIONS
        try:
            mime_type = MIME_MAP.get(ext, "text/plain") if is_image else ""
            raw_text = resume_agent.parse_file(file_bytes, ext, mime_type)
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"Could not extract text: {str(e)}")

        try:
            structured_data = resume_agent.extract_structured_data(raw_text)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"AI parsing failed: {str(e)}")

        # Store resume
        resume_id = str(uuid.uuid4())
        structured_data["filename"] = filename
        await hiring_store.save_resume(resume_id, structured_data, user_id)

    # 2. ATS check
    ats_result = None
    try:
        jd_for_ats = jd_text if jd_text and jd_text.strip() else None
        ats_result = ats_agent.check_ats(raw_text, jd_for_ats)
        ats_result["resume_id"] = resume_id
        score = ats_result.get("score", 0.0)
        await hiring_store.save_ats_score(resume_id, score)
    except Exception as e:
        logger.warning("ATS check failed in /resume/check: %s", e)

    # 3. Summary
    summary_data = None
    try:
        summary_data = summary_agent.summarize(structured_data)
    except Exception as e:
        logger.warning("Summary failed in /resume/check: %s", e)

    # 4. Skill gap + recommendation (only if JD provided)
    skill_gap_data = None
    rec_data = None
    if jd_text and jd_text.strip():
        _check_service(jd_agent, "JD agent")
        _check_service(skill_gap_agent, "Skill gap agent")
        _check_service(hiring_rec_agent, "Hiring recommendation agent")
        try:
            jd_data = jd_agent.parse_jd(jd_text)
            skill_gap_data = skill_gap_agent.analyze(structured_data, jd_data)
            rec_data = hiring_rec_agent.recommend(structured_data, jd_data, skill_gap_data)
        except Exception as e:
            logger.warning("Skill gap/recommendation failed: %s", e)

    return ResumeCheckResponse(
        resume_id=resume_id,
        resume_data=structured_data,
        ats_result=ats_result,
        summary=summary_data,
        skill_gap=skill_gap_data,
        recommendation=rec_data,
    )


# ==============================================================================
# BULK UPLOAD (Workflow 3 — HR Teams, Temporary Processing)
# ==============================================================================

import os
import shutil
from config import BASE_DIR

BULK_TEMP_DIR = BASE_DIR / "app" / "uploads" / "bulk_temp"
BULK_TEMP_DIR.mkdir(parents=True, exist_ok=True)

def count_file_candidates(file_path: str) -> int:
    import csv
    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".json":
        try:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                data = json.load(f)
            if isinstance(data, list):
                return len(data)
            return 1 if isinstance(data, dict) and is_redrob_candidate(data) else 0
        except Exception:
            return 0
    elif ext == ".jsonl":
        count = 0
        try:
            with open(file_path, "rb") as f:
                for line in f:
                    if line.strip():
                        count += 1
        except Exception:
            pass
        return count
    elif ext in {".csv", ".tsv"}:
        count = 0
        try:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                reader = csv.reader(f)
                # Skip header
                next(reader, None)
                for row in reader:
                    if any(cell.strip() for cell in row):
                        count += 1
        except Exception:
            pass
        return count
    else:
        return 1

def stream_redrob_candidates(file_path: str):
    """Generator to stream candidates from a JSON or JSONL file on disk to avoid OOM."""
    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".json":
        try:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                data = json.load(f)
            if isinstance(data, list):
                for item in data:
                    if is_redrob_candidate(item):
                        yield map_redrob_candidate_to_resume_data(item)
            elif isinstance(data, dict):
                if is_redrob_candidate(data):
                    yield map_redrob_candidate_to_resume_data(data)
        except Exception as e:
            logger.warning("Error reading JSON file %s: %s", file_path, e)
    else:
        # JSONL file
        try:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        item = json.loads(line)
                        if is_redrob_candidate(item):
                            yield map_redrob_candidate_to_resume_data(item)
                    except json.JSONDecodeError:
                        pass
        except Exception as e:
            logger.warning("Error streaming JSONL file %s: %s", file_path, e)

def stream_csv_candidates(file_path: str):
    """Generator to stream candidates from a CSV or TSV file, parsing fields dynamically."""
    import csv
    import re
    
    try:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            sample = f.read(2048)
            f.seek(0)
            dialect = csv.excel
            if sample:
                try:
                    dialect = csv.Sniffer().sniff(sample)
                except Exception:
                    pass
            
            reader = csv.reader(f, dialect)
            headers = next(reader, None)
            if not headers:
                return
            
            # Normalize headers to lowercase
            headers_clean = [h.strip().lower() for h in headers]
            
            def find_col(keywords):
                for i, h in enumerate(headers_clean):
                    if any(kw in h for kw in keywords):
                        return i
                return -1
                
            name_idx = find_col(["name", "candidate", "full name", "first name"])
            email_idx = find_col(["email", "mail", "email address", "email_address"])
            phone_idx = find_col(["phone", "mobile", "contact"])
            location_idx = find_col(["location", "city", "country", "address"])
            skills_idx = find_col(["skills", "technologies", "tech stack", "expertise"])
            exp_idx = find_col(["experience", "years of experience", "total experience", "exp"])
            edu_idx = find_col(["education", "degree", "qualification"])
            summary_idx = find_col(["summary", "about", "profile", "headline", "description"])
            
            for row_idx, row in enumerate(reader):
                if not row or not any(cell.strip() for cell in row):
                    continue
                if len(row) < len(headers):
                    row = row + [""] * (len(headers) - len(row))
                    
                name = row[name_idx].strip() if name_idx != -1 and row[name_idx] else f"Candidate {row_idx + 1}"
                email = row[email_idx].strip() if email_idx != -1 and row[email_idx] else f"candidate.{row_idx + 1}@example.com"
                phone = row[phone_idx].strip() if phone_idx != -1 else "+1-000-000-0000"
                location = row[location_idx].strip() if location_idx != -1 else ""
                summary = row[summary_idx].strip() if summary_idx != -1 else ""
                
                exp_val = 0.0
                if exp_idx != -1 and row[exp_idx]:
                    exp_str = row[exp_idx].strip()
                    matches = re.findall(r"[-+]?\d*\.\d+|\d+", exp_str)
                    if matches:
                        try:
                            exp_val = float(matches[0])
                        except ValueError:
                            pass
                            
                skills_list = []
                if skills_idx != -1 and row[skills_idx]:
                    raw_skills = row[skills_idx].strip()
                    delimiters = [";", ",", "|"]
                    split_skills = [raw_skills]
                    for d in delimiters:
                        if d in raw_skills:
                            split_skills = [s.strip() for s in raw_skills.split(d) if s.strip()]
                            break
                    for s in split_skills:
                        skills_list.append({
                            "name": s,
                            "proficiency": "Intermediate",
                            "years": 0.0
                        })
                        
                edu_list = []
                if edu_idx != -1 and row[edu_idx]:
                    edu_str = row[edu_idx].strip()
                    edu_list.append({
                        "degree": edu_str,
                        "institution": "",
                        "year": "",
                        "gpa": "",
                        "field_of_study": ""
                    })
                    
                cand = {
                    "id": str(uuid.uuid4()),
                    "name": name,
                    "email": email,
                    "phone": phone,
                    "location": location,
                    "summary": summary,
                    "total_experience_years": exp_val,
                    "skills": skills_list,
                    "experience": [],
                    "education": edu_list,
                    "projects": [],
                    "certifications": [],
                    "achievements": [],
                    "leadership": [],
                    "languages": [],
                    "raw_text": ", ".join(row)
                }
                yield cand
    except Exception as e:
        logger.error("Error streaming CSV file: %s", e)


def parse_date_helpers(d_str):
    if not d_str:
        return None
    from datetime import datetime
    try:
        return datetime.strptime(d_str, "%Y-%m-%d")
    except Exception:
        return None

def is_honeypot_candidate(cand):
    skills = cand.get("skills", [])
    history = cand.get("career_history", [])
    
    # Honeypot Check 1: Expert proficiency in 3 or more skills with 0 months used
    expert_0_months = sum(1 for s in skills if s.get("proficiency", "").lower() == "expert" and s.get("duration_months", 0) == 0)
    if expert_0_months >= 3:
        return True, f"profile shows {expert_0_months} expert skills with 0 months of use (impossible profile)"
        
    # Honeypot Check 2: Experience duration exceeds years elapsed since company start_date
    for exp in history:
        start = parse_date_helpers(exp.get("start_date"))
        end = parse_date_helpers(exp.get("end_date"))
        dur = exp.get("duration_months", 0)
        if start:
            if end:
                diff_months = (end.year - start.year) * 12 + (end.month - start.month)
                if dur > diff_months + 6:
                    return True, f"claims to work {dur} months between {exp.get('start_date')} and {exp.get('end_date')} (impossible range)"
            else:
                max_possible_months = (2026 - start.year) * 12 + (6 - start.month)
                if dur > max_possible_months + 6:
                    return True, f"claims to work {dur} months since {exp.get('start_date')} at {exp.get('company')} (impossible timeline)"
                
    return False, ""

def calculate_candidate_score(cand):
    profile = cand.get("profile") or {}
    skills = cand.get("skills", [])
    history = cand.get("career_history", [])
    signals = cand.get("redrob_signals", {})
    
    score = 0.0
    
    honeypot, honeypot_reason = is_honeypot_candidate(cand)
    if honeypot:
        return 0.0, honeypot_reason, True
        
    reasons = []
    
    country = str(profile.get("country", "")).lower()
    location = str(profile.get("location", "")).lower()
    willing_relocate = signals.get("willing_to_relocate", False)
    
    in_india = (country == "india" or location in {"pune", "noida", "bangalore", "delhi", "delhi ncr", "mumbai", "hyderabad", "gurgaon", "chennai", "kolkata", "jaipur", "coimbatore", "chandigarh", "vizag"})
    preferred_location = (location in {"pune", "noida", "delhi ncr", "gurgaon", "delhi"})
    
    location_score = 0.0
    if preferred_location:
        location_score = 1.0
        reasons.append(f"based in preferred location ({profile.get('location')})")
    elif in_india:
        if willing_relocate:
            location_score = 0.8
            reasons.append("located in India and willing to relocate")
        else:
            location_score = 0.5
            reasons.append(f"based in India ({profile.get('location')})")
    else:
        location_score = 0.1
        reasons.append(f"remote candidate based in {profile.get('location', 'outside India')}")
        
    score += location_score * 10
    
    exp_years = profile.get("years_of_experience") or 0.0
    exp_score = 0.0
    
    if 6.0 <= exp_years <= 8.0:
        exp_score = 1.0
        reasons.append(f"has ideal experience of {exp_years} years")
    elif 5.0 <= exp_years <= 9.0:
        exp_score = 0.8
        reasons.append(f"matches experience requirement with {exp_years} years")
    elif 3.0 <= exp_years < 5.0:
        exp_score = 0.4
        reasons.append(f"more junior experience level of {exp_years} years")
    elif 9.0 < exp_years <= 12.0:
        exp_score = 0.6
        reasons.append(f"more senior experience level of {exp_years} years")
    else:
        exp_score = 0.1
        reasons.append(f"non-matching experience level of {exp_years} years")
        
    score += exp_score * 15

    skill_names = {str(s.get("name", "")).lower() for s in skills}

    all_research = True if len(history) > 0 else False
    for exp in history:
        title = str(exp.get("title", "")).lower()
        if not any(kw in title for kw in ["research", "fellow", "postdoc", "academic", "phd", "scientist"]):
            all_research = False
            break
        if any(kw in title for kw in ["engineer", "developer", "programmer", "architect"]):
            all_research = False
            break
            
    if all_research and len(history) > 0:
        score -= 20.0
        reasons.append("has academic/research-only background without production deployment experience")

    has_recent_llm = any(kw in name for name in skill_names for kw in ["langchain", "openai", "gpt", "prompt engineering", "claude", "llm"])
    has_pre_llm = any(kw in name for name in skill_names for kw in ["scikit-learn", "tensorflow", "pytorch", "nlp", "information retrieval", "elasticsearch", "solr", "xgboost", "machine learning", "data science", "spacy", "nltk", "bm25", "faiss"])
    if has_recent_llm and not has_pre_llm:
        score -= 15.0
        reasons.append("AI experience consists primarily of recent LLM APIs/frameworks without foundational pre-LLM ML or retrieval experience")

    current_job = next((j for j in history if j.get("is_current")), None)
    if current_job:
        curr_title = str(current_job.get("title", "")).lower()
        curr_dur = current_job.get("duration_months", 0)
        is_non_coding_title = any(kw in curr_title for kw in ["architect", "manager", "director", "scrum master", "lead developer", "tech lead"])
        if is_non_coding_title and curr_dur >= 18:
            score -= 10.0
            reasons.append(f"currently in non-coding '{current_job.get('title')}' role for {curr_dur} months")

    if len(history) >= 3:
        avg_duration = sum(j.get("duration_months", 0) for j in history) / len(history)
        if avg_duration < 18.0:
            score -= 10.0
            reasons.append(f"career trajectory shows frequent company changes (averaging {avg_duration:.1f} months per role)")

    has_cv_speech = any(kw in name for name in skill_names for kw in ["opencv", "yolo", "cnn", "image classification", "computer vision", "asr", "speech", "tts", "robotics"])
    has_nlp_ir = any(kw in name for name in skill_names for kw in ["nlp", "embeddings", "vector search", "retrieval", "elasticsearch", "pinecone", "weaviate", "milvus", "rag", "information retrieval", "bm25", "search", "llamaindex", "langchain"])
    if has_cv_speech and not has_nlp_ir:
        score -= 15.0
        reasons.append("primary expertise is in computer vision or speech processing without significant NLP or Information Retrieval (IR) experience")

    service_companies = {
        "tcs", "tata consultancy services", "infosys", "wipro", "accenture", 
        "cognizant", "capgemini", "tech mahindra", "mphasis", "l&t infotech",
        "hcl", "hcl technologies", "ltts", "mindtree", "ust global", "wipro limited"
    }
    
    total_companies = 0
    service_company_count = 0
    product_company_count = 0
    
    for job in history:
        comp = str(job.get("company", "")).lower()
        if not comp:
            continue
        total_companies += 1
        
        is_service = any(srv in comp for srv in service_companies) or "services" in comp or "consulting" in comp
        if is_service:
            service_company_count += 1
        else:
            product_company_count += 1
            
    company_score = 1.0
    if total_companies > 0:
        if service_company_count == total_companies:
            company_score = 0.2
            reasons.append("career background is entirely within service/consulting companies (e.g. TCS/Infosys)")
        elif product_company_count > 0:
            company_score = 1.0
            reasons.append("has strong product-company engineering background")
    else:
        company_score = 0.5
        
    score += company_score * 15

    current_title = str(profile.get("current_title", "")).lower()
    role_keywords = {
        "ai engineer", "machine learning", "ml engineer", "nlp", "nlp engineer",
        "data scientist", "data science", "applied ml", "search engineer", 
        "information retrieval", "backend engineer", "software engineer", "full stack"
    }
    disallowed_role_keywords = {
        "marketing", "sales", "hr", "recruiter", "manager", "designer", 
        "product manager", "analyst", "content", "business developer", "accountant", "customer support"
    }
    
    title_score = 0.5
    if current_title:
        has_allowed = any(kw in current_title for kw in role_keywords)
        has_disallowed = any(kw in current_title for kw in disallowed_role_keywords)
        
        if has_allowed and not has_disallowed:
            title_score = 1.0
            reasons.append(f"currently works in relevant role: '{profile.get('current_title')}'")
        elif has_disallowed:
            title_score = 0.05
            reasons.append(f"unrelated current role title: '{profile.get('current_title')}' (potential keyword-stuffer)")
        else:
            title_score = 0.6
            reasons.append(f"current title is adjacent: '{profile.get('current_title')}'")
            
    score += title_score * 15

    embed_matched = any(kw in name for name in skill_names for kw in ["embedding", "sentence-transformer", "retrieval", "semantic search", "bge", "e5", "dense retrieval"])
    vector_matched = any(kw in name for name in skill_names for kw in ["pinecone", "weaviate", "qdrant", "milvus", "elasticsearch", "faiss", "vector search", "opensearch", "hybrid search", "pgvector"])
    eval_matched = any(kw in name for name in skill_names for kw in ["ndcg", "mrr", "map", "eval", "ranking", "a/b test", "learning to rank", "ndcg@"])
    python_matched = "python" in skill_names
    
    tech_score = 0.0
    matched_areas = []
    if embed_matched:
        tech_score += 0.35
        matched_areas.append("embeddings/retrieval")
    if vector_matched:
        tech_score += 0.35
        matched_areas.append("vector databases")
    if eval_matched:
        tech_score += 0.20
        matched_areas.append("ranking evaluation")
    if python_matched:
        tech_score += 0.10
        matched_areas.append("Python programming")
        
    if matched_areas:
        reasons.append(f"possesses critical skills in {', '.join(matched_areas)}")
    else:
        reasons.append("lacks required core technical skills")
        
    score += tech_score * 25

    from datetime import datetime
    last_act = parse_date_helpers(signals.get("last_active_date"))
    response_rate = signals.get("recruiter_response_rate", 0.0)
    open_to_work = signals.get("open_to_work_flag", False)
    
    active_score = 1.0
    if last_act:
        days_inactive = (datetime(2026, 6, 26) - last_act).days
        if days_inactive > 180:
            active_score -= 0.6
            reasons.append("candidate has been inactive for over 6 months")
        elif days_inactive < 30:
            active_score += 0.1
            reasons.append("highly active recently")
            
    if response_rate < 0.20:
        active_score -= 0.4
        reasons.append("very low recruiter message response rate")
    elif response_rate > 0.70:
        active_score += 0.1
        reasons.append("exceptional recruiter engagement rates")
        
    if open_to_work:
        active_score += 0.1
        
    active_score = max(0.1, min(1.2, active_score))
    score = score * active_score
    
    matching_skills_found = []
    for skill_name_target in ["Pinecone", "Weaviate", "Qdrant", "Milvus", "Elasticsearch", "FAISS", "Python", "PyTorch", "TensorFlow", "NLP", "RAG", "LlamaIndex", "LangChain", "Sentence Transformers", "BM25", "Learning to Rank", "Embeddings"]:
        if any(s.get("name", "").lower() == skill_name_target.lower() for s in skills):
            matching_skills_found.append(skill_name_target)
            
    loc_str = ""
    if preferred_location:
        loc_str = f"based in preferred hybrid location ({profile.get('location')})"
    elif in_india:
        if willing_relocate:
            loc_str = "located in India and willing to relocate to Noida/Pune"
        else:
            loc_str = f"based in India ({profile.get('location')})"
    else:
        loc_str = f"located outside India ({profile.get('location')})"
        
    sentence_1 = f"Senior AI Engineer candidate with {exp_years} years of experience, {loc_str}."
    
    sentence_2 = ""
    if matching_skills_found:
        skills_phrase = ", ".join(matching_skills_found[:3])
        sentence_2 = f" Demonstrates hands-on experience with {skills_phrase}."
        
    sentence_3 = ""
    if last_act:
        days_inactive = (datetime(2026, 6, 26) - last_act).days
        if days_inactive > 180:
            sentence_3 = " Note: low availability due to inactivity over 6 months."
        elif response_rate < 0.20:
            sentence_3 = " Note: low responsiveness to recruiter messages."
        elif response_rate > 0.70:
            sentence_3 = " High responsiveness and platform engagement."
            
    text_reason = f"{sentence_1}{sentence_2}{sentence_3}".strip()
        
    final_score = min(1.0, max(0.0, score / 100.0))
    return final_score, text_reason, False

def make_simulated_redrob_candidate(structured):
    import re
    skills = []
    for s in structured.get("skills", []):
        if isinstance(s, dict):
            months = int(float(s.get("years", 0)) * 12.0)
            skills.append({
                "name": s.get("name", ""),
                "proficiency": str(s.get("proficiency", "intermediate")).lower(),
                "duration_months": months
            })
        else:
            skills.append({
                "name": str(s),
                "proficiency": "intermediate",
                "duration_months": 12
            })
            
    history = []
    for exp in structured.get("experience", []):
        dur_str = str(exp.get("duration", "")).lower()
        duration_months = 12
        try:
            m_yr = re.search(r"(\d+)\s*yr", dur_str)
            m_mo = re.search(r"(\d+)\s*mo", dur_str)
            yrs = int(m_yr.group(1)) if m_yr else 0
            mos = int(m_mo.group(1)) if m_mo else 0
            if yrs or mos:
                duration_months = yrs * 12 + mos
        except Exception:
            pass
            
        history.append({
            "company": exp.get("company", ""),
            "title": exp.get("title", ""),
            "start_date": exp.get("start_date", ""),
            "end_date": None if exp.get("end_date", "").lower() in {"present", "current"} else exp.get("end_date", ""),
            "duration_months": duration_months,
            "is_current": exp.get("end_date", "").lower() in {"present", "current"}
        })
        
    loc = structured.get("location", "")
    country = "India" if any(k in str(loc).lower() for k in ["india", "pune", "noida", "bangalore", "mumbai", "delhi", "hyderabad", "chennai", "kolkata", "jaipur"]) else "unknown"

    simulated = {
        "profile": {
            "years_of_experience": float(structured.get("total_experience_years") or 0.0),
            "current_title": structured.get("experience", [{}])[0].get("title", "") if structured.get("experience") else "",
            "location": loc,
            "country": country,
            "anonymized_name": structured.get("name") or "Unknown"
        },
        "skills": skills,
        "career_history": history,
        "redrob_signals": {
            "recruiter_response_rate": 0.8,
            "last_active_date": "2026-06-01"
        }
    }
    return simulated

async def process_bulk_job_bg(job_id: str, job_dir_path: str, jd_text: Optional[str], max_candidates: Optional[int] = None):
    logger.info("Starting background processing for job %s (max_candidates=%s)", job_id, max_candidates)
    total_processed = 0
    total_failed = 0
    try:
        # Parse JD once if provided
        jd_data = None
        if jd_text and jd_text.strip():
            try:
                jd_data = jd_agent.parse_jd(jd_text)
            except Exception as e:
                logger.warning("JD parsing failed in background task: %s", e)

        # Get list of files
        files = [os.path.join(job_dir_path, f) for f in os.listdir(job_dir_path) if os.path.isfile(os.path.join(job_dir_path, f))]
        
        batch_candidates = []
        batch_size = 1000

        for file_path in files:
            if max_candidates is not None and (total_processed + total_failed) >= max_candidates:
                break
            filename = os.path.basename(file_path)
            ext = os.path.splitext(filename)[1].lower()
            
            if ext not in ALLOWED_EXTENSIONS:
                total_failed += 1
                continue

            candidate_stream = None
            if ext in {".json", ".jsonl"}:
                candidate_stream = stream_redrob_candidates(file_path)
            elif ext in {".csv", ".tsv"}:
                candidate_stream = stream_csv_candidates(file_path)

            if candidate_stream is not None:
                for cand in candidate_stream:
                    if max_candidates is not None and (total_processed + total_failed) >= max_candidates:
                        break
                    try:
                        structured = cand
                        
                        original_cand = None
                        if "raw_text" in structured:
                            try:
                                original_cand = json.loads(structured["raw_text"])
                            except Exception:
                                pass
                                
                        if original_cand:
                            final_score, text_reason, is_hp = calculate_candidate_score(original_cand)
                            match_score = final_score * 100.0
                            ats_score = final_score * 100.0
                            skills_lower = {s.get("name", "").lower() for s in original_cand.get("skills", []) if isinstance(s, dict)}
                            missing_skills = []
                            if jd_data:
                                req_skills = jd_data.get("required_skills", [])
                                if req_skills:
                                    missing_skills = [s for s in req_skills if s.lower() not in skills_lower]
                        else:
                            simulated = make_simulated_redrob_candidate(structured)
                            final_score, text_reason, is_hp = calculate_candidate_score(simulated)
                            match_score = final_score * 100.0
                            ats_score = final_score * 100.0
                            skills_lower = {s.get("name", "").lower() for s in simulated.get("skills", []) if isinstance(s, dict)}
                            missing_skills = []
                            if jd_data:
                                req_skills = jd_data.get("required_skills", [])
                                if req_skills:
                                    missing_skills = [s for s in req_skills if s.lower() not in skills_lower]
                                    
                        recommendation = "Recommended"
                        if match_score >= 80:
                            recommendation = "Highly Recommended"
                        elif match_score >= 60:
                            recommendation = "Recommended"
                        elif match_score >= 40:
                            recommendation = "Neutral"
                        else:
                            recommendation = "Not Recommended"
                            
                        summary_text = text_reason
                        
                        strengths = []
                        if original_cand:
                            adv_skills = [s.get("name") for s in original_cand.get("skills", []) if isinstance(s, dict) and s.get("proficiency", "").lower() in {"advanced", "expert"}]
                        else:
                            adv_skills = [s.get("name") for s in simulated.get("skills", []) if isinstance(s, dict) and s.get("proficiency", "").lower() in {"advanced", "expert"}]
                            
                        if adv_skills:
                            strengths.append(f"Expertise in {', '.join(adv_skills[:3])}")
                            
                        exp_years = structured.get("total_experience_years") or 0.0
                        if exp_years >= 5:
                            strengths.append(f"Has {exp_years} years of professional experience")
                        else:
                            strengths.append(f"Has {exp_years} years of experience")
                            
                        if not strengths:
                            strengths = ["Strong candidate profile", "Ready for technical evaluation"]
                            
                        weaknesses = []
                        if is_hp:
                            weaknesses.append("Profile flagged with impossible/fraudulent data")
                        if missing_skills:
                            weaknesses.append(f"Lacks specific required skills: {', '.join(missing_skills[:2])}")
                        if not weaknesses:
                            weaknesses = ["No critical concerns identified"]

                        skills_list = [
                            s.get("name", s) if isinstance(s, dict) else str(s)
                            for s in structured.get("skills", [])
                        ][:15]

                        edu_str = ", ".join([
                            f"{e.get('degree', '')} - {e.get('institution', '')}"
                            for e in structured.get("education", [])
                        ])[:200]

                        raw_text_to_save = json.dumps(original_cand) if original_cand else json.dumps(simulated)
                        batch_candidates.append({
                            "job_id": job_id,
                            "filename": filename,
                            "name": structured.get("name") or "Unknown",
                            "email": structured.get("email"),
                            "total_experience_years": structured.get("total_experience_years"),
                            "skills": skills_list,
                            "education": edu_str,
                            "ats_score": ats_score,
                            "match_score": match_score,
                            "recommendation": recommendation,
                            "summary": summary_text[:500],
                            "strengths": strengths[:5],
                            "weaknesses": weaknesses[:5],
                            "missing_skills": missing_skills[:10],
                            "status": "Processed",
                            "error": None,
                            "raw_text": raw_text_to_save
                        })
                        total_processed += 1
                    except Exception as ex:
                        logger.warning("Failed to process structured candidate from %s: %s", filename, ex)
                        total_failed += 1

                    if len(batch_candidates) >= batch_size:
                        try:
                            await hiring_store.save_bulk_candidates(batch_candidates)
                        except Exception as save_ex:
                            logger.error("Failed to save batch of candidates: %s", save_ex)
                        finally:
                            batch_candidates = []
                        await hiring_store.update_bulk_job(job_id, "processing", total_processed, total_failed)

            else:
                try:
                    with open(file_path, "rb") as f:
                        file_bytes = f.read()

                    if len(file_bytes) == 0 or len(file_bytes) > MAX_FILE_SIZE:
                        raise ValueError("File empty or too large")

                    mime_type = MIME_MAP.get(ext, "text/plain") if ext in IMAGE_EXTENSIONS else ""
                    raw_text = resume_agent.parse_file(file_bytes, ext, mime_type)
                    structured = resume_agent.extract_structured_data(raw_text)

                    ats_score = 0.0
                    try:
                        jd_for_ats = jd_text if jd_text and jd_text.strip() else None
                        ats_result = ats_agent.check_ats(raw_text, jd_for_ats)
                        ats_score = float(ats_result.get("score", 0.0))
                    except Exception:
                        pass

                    summary_text = ""
                    strengths = []
                    weaknesses = []
                    try:
                        summary_result = summary_agent.summarize(structured)
                        summary_text = summary_result.get("professional_summary", "")
                        strengths = summary_result.get("strengths", [])
                        weaknesses = summary_result.get("weaknesses", [])
                    except Exception:
                        pass

                    match_score = 0.0
                    missing_skills = []
                    recommendation = ""
                    if jd_data:
                        try:
                            gap = skill_gap_agent.analyze(structured, jd_data)
                            match_score = float(gap.get("match_percentage", 0.0))
                            missing_skills = gap.get("missing_skills", [])
                        except Exception:
                            pass
                        try:
                            _check_service(hiring_rec_agent, "Hiring recommendation agent")
                            rec = hiring_rec_agent.recommend(structured, jd_data)
                            recommendation = rec.get("verdict", "")
                        except Exception:
                            pass

                    skills_list = [
                        s.get("name", s) if isinstance(s, dict) else str(s)
                        for s in structured.get("skills", [])
                    ][:15]

                    edu_str = ", ".join([
                        f"{e.get('degree', '')} - {e.get('institution', '')}"
                        for e in structured.get("education", [])
                    ])[:200]

                    batch_candidates.append({
                        "job_id": job_id,
                        "filename": filename,
                        "name": structured.get("name") or "Unknown",
                        "email": structured.get("email"),
                        "total_experience_years": structured.get("total_experience_years"),
                        "skills": skills_list,
                        "education": edu_str,
                        "ats_score": ats_score,
                        "match_score": match_score,
                        "recommendation": recommendation,
                        "summary": summary_text[:500],
                        "strengths": strengths[:5],
                        "weaknesses": weaknesses[:5],
                        "missing_skills": missing_skills[:10],
                        "status": "Processed",
                        "error": None,
                        "raw_text": json.dumps(structured)
                    })
                    total_processed += 1
                except Exception as e:
                    logger.warning("Bulk file processing failed for %s: %s", filename, e)
                    batch_candidates.append({
                        "job_id": job_id,
                        "filename": filename,
                        "name": "Unknown",
                        "email": None,
                        "total_experience_years": None,
                        "skills": [],
                        "education": "",
                        "ats_score": 0.0,
                        "match_score": 0.0,
                        "recommendation": "",
                        "summary": "",
                        "strengths": [],
                        "weaknesses": [],
                        "missing_skills": [],
                        "status": "Failed",
                        "error": str(e)[:200]
                    })
                    total_failed += 1

                if len(batch_candidates) >= batch_size:
                    try:
                        await hiring_store.save_bulk_candidates(batch_candidates)
                    except Exception as save_ex:
                        logger.error("Failed to save batch of candidates: %s", save_ex)
                    finally:
                        batch_candidates = []
                    await hiring_store.update_bulk_job(job_id, "processing", total_processed, total_failed)

        if batch_candidates:
            try:
                await hiring_store.save_bulk_candidates(batch_candidates)
            except Exception as save_ex:
                logger.error("Failed to save final batch of candidates: %s", save_ex)
                total_failed += len(batch_candidates)
            finally:
                batch_candidates = []
            
        await hiring_store.update_bulk_job(job_id, "completed", total_processed, total_failed)
        logger.info("Successfully completed background processing for job %s", job_id)
        
    except Exception as err:
        logger.error("Error running background bulk processing for job %s: %s", job_id, err, exc_info=True)
        await hiring_store.update_bulk_job(job_id, "failed", total_processed, total_failed, error=str(err))
    finally:
        shutil.rmtree(job_dir_path, ignore_errors=True)

@router.post("/bulk/upload", response_model=BulkUploadAsyncResponse)
async def bulk_upload(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    jd_text: Optional[str] = Form(None),
    max_candidates: Optional[str] = Form(None),
    authorization: Optional[str] = Header(None),
):
    """
    Upload multiple resumes for production-ready, asynchronous processing.
    Saves candidate files to disk and triggers background processing.
    """
    _check_service(hiring_store, "Hiring store")
    _check_service(resume_agent, "Resume agent")
    _check_service(ats_agent, "ATS agent")
    _check_service(summary_agent, "Summary agent")
    _check_service(user_service, "User service")

    user_id = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
        user = await user_service.get_user_by_token(token)
        if user:
            user_id = user.get("id")

    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Session expired or invalid token. Please log in again."
        )

    # Generate job_id & create directory
    job_id = str(uuid.uuid4())
    job_dir = BULK_TEMP_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    # Save uploaded files to job directory
    for upload_file in files:
        filename = upload_file.filename or ""
        ext = os.path.splitext(filename)[1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            continue
        
        file_path = job_dir / filename
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(upload_file.file, buffer)

    # Count total uploaded candidates across all files
    total_uploaded = 0
    saved_files = [os.path.join(job_dir, f) for f in os.listdir(job_dir) if os.path.isfile(os.path.join(job_dir, f))]
    for fp in saved_files:
        total_uploaded += count_file_candidates(fp)

    limit_candidates = None
    if max_candidates and max_candidates.strip().lower() != "all":
        try:
            limit_candidates = int(max_candidates)
            if limit_candidates <= 0:
                limit_candidates = None
        except ValueError:
            pass

    if limit_candidates is not None:
        total_uploaded = min(total_uploaded, limit_candidates)

    if total_uploaded == 0:
        shutil.rmtree(job_dir, ignore_errors=True)
        raise HTTPException(status_code=400, detail="No supported candidates found in uploaded files.")

    # Create job in database
    await hiring_store.create_bulk_job(job_id, total_uploaded, user_id=user_id, jd_text=jd_text)

    # Enqueue processing task
    background_tasks.add_task(process_bulk_job_bg, job_id, str(job_dir), jd_text, limit_candidates)

    return BulkUploadAsyncResponse(
        job_id=job_id,
        status="processing",
        total_uploaded=total_uploaded,
        message="Asynchronous processing started successfully."
    )

@router.get("/bulk/status/{job_id}", response_model=BulkJobStatusResponse)
async def get_bulk_status(
    job_id: str,
    authorization: Optional[str] = Header(None),
):
    """Query processing status of a bulk shortlist job."""
    _check_service(hiring_store, "Hiring store")
    _check_service(user_service, "User service")

    user_id = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
        user = await user_service.get_user_by_token(token)
        if user:
            user_id = user.get("id")

    if job_id in {"demo-data-pool", "demo-data-pool-all"}:
        limit_val = 100000 if job_id == "demo-data-pool-all" else 10000
        return BulkJobStatusResponse(
            job_id=job_id,
            title=f"Demo Data Folder (candidates.jsonl) ({limit_val} candidates) [No DB]",
            status="completed",
            total_uploaded=limit_val,
            total_processed=limit_val,
            total_failed=0,
            error=None,
            user_id="system",
            jd_text="Demo Data Folder",
            created_at=datetime.datetime.utcnow().isoformat(),
            updated_at=datetime.datetime.utcnow().isoformat()
        )

    if job_id in DEMO_DATA_JOBS:
        return BulkJobStatusResponse(**DEMO_DATA_JOBS[job_id]["job"])

    job = await hiring_store.get_bulk_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    job_user_id = job.get("user_id")
    if job_id != "default-candidates-pool" and job_user_id and job_user_id != "guest-user" and job_user_id != user_id:
        raise HTTPException(status_code=403, detail="Access denied to this bulk job data")

    return BulkJobStatusResponse(**job)

@router.get("/bulk/candidates/{job_id}", response_model=BulkCandidatesPaginatedResponse)
async def get_bulk_candidates(
    job_id: str,
    limit: int = 10,
    offset: int = 0,
    sort_by: str = "match_score",
    sort_dir: str = "desc",
    authorization: Optional[str] = Header(None),
):
    """Fetch paginated candidates list for a processed bulk shortlist job."""
    _check_service(hiring_store, "Hiring store")
    _check_service(user_service, "User service")

    user_id = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
        user = await user_service.get_user_by_token(token)
        if user:
            user_id = user.get("id")

    if job_id in {"demo-data-pool", "demo-data-pool-all"}:
        limit_val = 100000 if job_id == "demo-data-pool-all" else 10000
        return BulkCandidatesPaginatedResponse(
            candidates=[],
            total=limit_val,
            limit=limit,
            offset=offset
        )

    if job_id in DEMO_DATA_JOBS:
        candidates = DEMO_DATA_JOBS[job_id]["candidates"]
        reverse = (sort_dir.lower() == "desc")
        
        def get_sort_key(c):
            val = c.get(sort_by)
            if val is None:
                return 0
            return val
            
        sorted_list = sorted(candidates, key=get_sort_key, reverse=reverse)
        paginated = sorted_list[offset:offset+limit]
        return BulkCandidatesPaginatedResponse(
            candidates=paginated,
            total=len(candidates),
            limit=limit,
            offset=offset
        )

    job = await hiring_store.get_bulk_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    job_user_id = job.get("user_id")
    if job_id != "default-candidates-pool" and job_user_id and job_user_id != "guest-user" and job_user_id != user_id:
        raise HTTPException(status_code=403, detail="Access denied to this bulk job data")

    candidates, total = await hiring_store.list_bulk_candidates(
        job_id=job_id,
        limit=limit,
        offset=offset,
        sort_by=sort_by,
        sort_dir=sort_dir
    )
    return BulkCandidatesPaginatedResponse(
        candidates=candidates,
        total=total,
        limit=limit,
        offset=offset
    )


@router.get("/bulk/export/excel/{job_id}")
async def export_bulk_candidates_excel(
    job_id: str,
    limit: Optional[int] = None,
    authorization: Optional[str] = Header(None),
):
    """Export candidates for a bulk shortlist job to an Excel file with optional limit."""
    _check_service(hiring_store, "Hiring store")
    _check_service(user_service, "User service")
    
    user_id = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
        user = await user_service.get_user_by_token(token)
        if user:
            user_id = user.get("id")

    if job_id in DEMO_DATA_JOBS:
        sorted_cands = sorted(DEMO_DATA_JOBS[job_id]["candidates"], key=lambda c: c.get("match_score", 0), reverse=True)
        fetch_limit = limit if (limit is not None and limit > 0) else len(sorted_cands)
        candidates = sorted_cands[:fetch_limit]
    else:
        # Check if job exists
        job = await hiring_store.get_bulk_job(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        job_user_id = job.get("user_id")
        if job_id != "default-candidates-pool" and job_user_id and job_user_id != "guest-user" and job_user_id != user_id:
            raise HTTPException(status_code=403, detail="Access denied to this bulk job data")
            
        fetch_limit = limit if (limit is not None and limit > 0) else 100000
        
        # Retrieve candidates with pagination limits if provided, else all
        candidates, _ = await hiring_store.list_bulk_candidates(
            job_id=job_id,
            limit=fetch_limit,
            offset=0,
            sort_by="match_score",
            sort_dir="desc"
        )
    
    # Generate Excel workbook in memory
    import io
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment
    from fastapi.responses import StreamingResponse
    
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Shortlist Results"
    
    # Headers
    headers = [
        "Candidate Name", "Email", "Total Experience (Years)", 
        "ATS Score", "JD Match Score", "Recommendation Verdict", 
        "Key Skills", "Education Background", "Professional Summary"
    ]
    ws.append(headers)
    
    # Header styling
    header_font = Font(name="Arial", size=11, bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="4F46E5", end_color="4F46E5", fill_type="solid") # Violet background
    header_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
    
    ws.row_dimensions[1].height = 28
    
    for col_num in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_num)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_align
        
    # Data rows
    for c in candidates:
        skills = c.get("skills", [])
        skills_str = ", ".join(skills) if isinstance(skills, list) else str(skills)
        row_data = [
            c.get("name", "Unknown"),
            c.get("email", ""),
            c.get("total_experience_years", 0.0),
            c.get("ats_score", 0.0),
            c.get("match_score", 0.0),
            c.get("recommendation", "Neutral"),
            skills_str,
            c.get("education", ""),
            c.get("summary", "")
        ]
        ws.append(row_data)
        
    # Auto-adjust column widths
    for col in ws.columns:
        max_len = 0
        col_letter = openpyxl.utils.get_column_letter(col[0].column)
        for cell in col:
            val = str(cell.value or '')
            if len(val) > max_len:
                max_len = len(val)
        ws.column_dimensions[col_letter].width = min(50, max(max_len + 3, 12))
        
    stream = io.BytesIO()
    wb.save(stream)
    stream.seek(0)
    
    filename = f"shortlist-results-{job_id[:8]}.xlsx"
    headers_resp = {
        "Content-Disposition": f'attachment; filename="{filename}"'
    }
    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers=headers_resp
    )


# ==============================================================================
# IMAGE MANAGEMENT ENDPOINTS
# ==============================================================================

@router.delete("/resume/{resume_id}/image")
async def delete_resume_image(resume_id: str):
    """Delete the profile image from a resume."""
    _check_service(hiring_store, "Hiring store")

    resume = await hiring_store.get_resume(resume_id)
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    deleted = await hiring_store.delete_resume_image(resume_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="No image found on this resume")

    return {"message": "Image deleted successfully", "resume_id": resume_id}


# ==============================================================================
# UTILITY ENDPOINTS
# ==============================================================================

@router.get("/resumes")
async def list_resumes(
    own: bool = False,
    authorization: Optional[str] = Header(None),
):
    """List stored resumes. If own=True, only return current user's resumes."""
    _check_service(hiring_store, "Hiring store")

    user_id = None
    if own:
        _check_service(user_service, "User service")
        if authorization and authorization.startswith("Bearer "):
            token = authorization[7:]
            user = await user_service.get_user_by_token(token)
            if user:
                user_id = user.get("id")
        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Session expired or invalid token. Please log in again."
            )

    resumes = await hiring_store.list_resumes(user_id=user_id)
    # Return lightweight summaries
    return {
        "resumes": [
            {
                "id": r.get("id"),
                "name": r.get("name", "Unknown"),
                "email": r.get("email"),
                "filename": r.get("filename"),
                "total_experience_years": r.get("total_experience_years"),
                "skills_count": len(r.get("skills", [])),
                "created_at": r.get("created_at"),
            }
            for r in resumes
        ],
        "total": len(resumes),
    }


@router.get("/resumes/{resume_id}")
async def get_resume(resume_id: str):
    """Get full resume data by ID."""
    _check_service(hiring_store, "Hiring store")
    resume = await hiring_store.get_resume(resume_id)
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    return resume


@router.get("/jobs")
async def list_jobs():
    """List all stored jobs."""
    _check_service(hiring_store, "Hiring store")
    jobs = await hiring_store.list_jobs()
    return {
        "jobs": [
            {
                "id": j.get("id"),
                "role": j.get("role", "Unknown"),
                "company": j.get("company"),
                "seniority": j.get("seniority"),
                "required_skills_count": len(j.get("required_skills", [])),
                "created_at": j.get("created_at"),
            }
            for j in jobs
        ],
        "total": len(jobs),
    }


@router.get("/jobs/{job_id}")
async def get_job(job_id: str):
    """Get full job data by ID."""
    _check_service(hiring_store, "Hiring store")
    job = await hiring_store.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

# ==============================================================================
# USER BULK SHORTLIST ARCHIVE & RE-RANK ENDPOINTS
# ==============================================================================

from pydantic import BaseModel

class BulkRerankRequest(BaseModel):
    jd_text: str

async def process_demo_folder_rerank_bg(new_job_id: str, new_jd_text: str, max_candidates: int = 10000):
    logger.info("Starting background demo folder re-ranking for job %s (limit %d)", new_job_id, max_candidates)
    total_processed = 0
    total_failed = 0
    try:
        # Parse JD once
        jd_data = None
        if new_jd_text and new_jd_text.strip():
            try:
                jd_data = jd_agent.parse_jd(new_jd_text)
            except Exception as e:
                logger.warning("JD parsing failed in demo folder rerank background task: %s", e)

        # Path to candidates.jsonl in backend/demo-data
        candidates_file = BASE_DIR.parent / "demo-data" / "candidates.jsonl"
        if not candidates_file.exists():
            candidates_file = Path("/Users/shanikumar/Desktop/desk-26/April-26/riti/backend/demo-data/candidates.jsonl")

        if not candidates_file.exists():
            raise FileNotFoundError(f"demo-data candidates.jsonl not found at {candidates_file}")

        batch_candidates = []
        
        with open(candidates_file, "r", encoding="utf-8", errors="ignore") as f:
            for line in f:
                if total_processed >= max_candidates:
                    break
                line = line.strip()
                if not line:
                    continue
                try:
                    cand = json.loads(line)
                    profile = cand.get("profile") or {}
                    
                    final_score, text_reason, is_hp = calculate_candidate_score(cand)
                    match_score = final_score * 100.0
                    ats_score = final_score * 100.0
                    
                    skills_lower = {s.get("name", "").lower() for s in cand.get("skills", []) if isinstance(s, dict)}
                    missing_skills = []
                    if jd_data:
                        req_skills = jd_data.get("required_skills", [])
                        if req_skills:
                            missing_skills = [s for s in req_skills if s.lower() not in skills_lower]
                            
                    recommendation = "Recommended"
                    if match_score >= 80:
                        recommendation = "Highly Recommended"
                    elif match_score >= 60:
                        recommendation = "Recommended"
                    elif match_score >= 40:
                        recommendation = "Neutral"
                    else:
                        recommendation = "Not Recommended"
                        
                    # Map skills
                    skills_list = []
                    for s in cand.get("skills", []):
                        if isinstance(s, dict):
                            skills_list.append(s.get("name", ""))
                        else:
                            skills_list.append(str(s))
                            
                    # Map education
                    edu_parts = []
                    for edu in cand.get("education", []):
                        if isinstance(edu, dict):
                            edu_parts.append(f"{edu.get('degree', '')} - {edu.get('institution', '')}")
                    edu_str = ", ".join(edu_parts)[:200]
                    
                    # Strengths and weaknesses
                    strengths = []
                    adv_skills = [s.get("name") for s in cand.get("skills", []) if isinstance(s, dict) and s.get("proficiency", "").lower() in {"advanced", "expert"}]
                    if adv_skills:
                        strengths.append(f"Expertise in {', '.join(adv_skills[:3])}")
                    exp_years = profile.get("years_of_experience") or 0.0
                    if exp_years >= 5:
                        strengths.append(f"Has {exp_years} years of professional experience")
                    else:
                        strengths.append(f"Has {exp_years} years of experience")
                        
                    weaknesses = []
                    if is_hp:
                        weaknesses.append("Profile flagged with impossible/fraudulent data")
                    if missing_skills:
                        weaknesses.append(f"Lacks specific required skills: {', '.join(missing_skills[:2])}")
                    if not weaknesses:
                        weaknesses = ["No critical concerns identified"]
                        
                    batch_candidates.append({
                        "job_id": new_job_id,
                        "filename": "candidates.jsonl",
                        "name": profile.get("anonymized_name") or cand.get("candidate_id") or "Unknown",
                        "email": f"{str(profile.get('anonymized_name', 'candidate')).lower().replace(' ', '.')}@example.com",
                        "total_experience_years": exp_years,
                        "skills": skills_list[:15],
                        "education": edu_str,
                        "ats_score": ats_score,
                        "match_score": match_score,
                        "recommendation": recommendation,
                        "summary": text_reason[:500],
                        "strengths": strengths[:5],
                        "weaknesses": weaknesses[:5],
                        "missing_skills": missing_skills[:10],
                        "status": "Processed",
                        "error": None,
                        "raw_text": line
                    })
                    total_processed += 1
                except Exception as e:
                    logger.warning("Error parsing candidate line in demo folder re-ranking: %s", e)
                    total_failed += 1
                    
                if len(batch_candidates) % 1000 == 0 and len(batch_candidates) > 0:
                    if new_job_id in DEMO_DATA_JOBS:
                        DEMO_DATA_JOBS[new_job_id]["job"]["total_processed"] = total_processed
                        DEMO_DATA_JOBS[new_job_id]["job"]["total_failed"] = total_failed
                        DEMO_DATA_JOBS[new_job_id]["job"]["updated_at"] = datetime.datetime.utcnow().isoformat()
                    await asyncio.sleep(0.01)

        if new_job_id in DEMO_DATA_JOBS:
            DEMO_DATA_JOBS[new_job_id]["candidates"] = batch_candidates
            DEMO_DATA_JOBS[new_job_id]["job"]["status"] = "completed"
            DEMO_DATA_JOBS[new_job_id]["job"]["total_processed"] = total_processed
            DEMO_DATA_JOBS[new_job_id]["job"]["total_failed"] = total_failed
            DEMO_DATA_JOBS[new_job_id]["job"]["updated_at"] = datetime.datetime.utcnow().isoformat()
            
        logger.info("Demo folder background re-ranking completed for job %s. Processed %s.", new_job_id, total_processed)
    except Exception as err:
        logger.error("Error in background demo folder re-ranking: %s", err, exc_info=True)
        if new_job_id in DEMO_DATA_JOBS:
            DEMO_DATA_JOBS[new_job_id]["job"]["status"] = "failed"
            DEMO_DATA_JOBS[new_job_id]["job"]["error"] = str(err)
            DEMO_DATA_JOBS[new_job_id]["job"]["updated_at"] = datetime.datetime.utcnow().isoformat()

async def process_bulk_rerank_bg(new_job_id: str, old_job_id: str, new_jd_text: str):
    logger.info("Starting background re-ranking from job %s to %s", old_job_id, new_job_id)
    total_processed = 0
    total_failed = 0
    try:
        # Parse JD once
        jd_data = None
        if new_jd_text and new_jd_text.strip():
            try:
                jd_data = jd_agent.parse_jd(new_jd_text)
            except Exception as e:
                logger.warning("JD parsing failed in rerank background task: %s", e)

        batch_size = 1000
        offset = 0
        
        while True:
            cursor = hiring_store.bulk_candidates.find({"job_id": old_job_id}).skip(offset).limit(batch_size)
            candidates = await cursor.to_list(length=batch_size)
            if not candidates:
                break
                
            batch_candidates = []
            for db_cand in candidates:
                try:
                    raw_text = db_cand.get("raw_text")
                    original_cand = None
                    if raw_text:
                        try:
                            original_cand = json.loads(raw_text)
                        except Exception:
                            pass
                            
                    if not original_cand:
                        original_cand = {
                            "profile": {
                                "years_of_experience": db_cand.get("total_experience_years") or 0.0,
                                "current_title": db_cand.get("name") or "Engineer",
                                "location": "",
                                "country": "India"
                            },
                            "skills": [{"name": s, "proficiency": "intermediate", "duration_months": 12} for s in db_cand.get("skills", [])],
                            "career_history": [],
                            "redrob_signals": {"recruiter_response_rate": 0.8}
                        }
                        
                    final_score, text_reason, is_hp = calculate_candidate_score(original_cand)
                    match_score = final_score * 100.0
                    ats_score = final_score * 100.0
                    
                    skills_lower = {s.get("name", "").lower() for s in original_cand.get("skills", []) if isinstance(s, dict)}
                    missing_skills = []
                    if jd_data:
                        req_skills = jd_data.get("required_skills", [])
                        if req_skills:
                            missing_skills = [s for s in req_skills if s.lower() not in skills_lower]
                            
                    recommendation = "Recommended"
                    if match_score >= 80:
                        recommendation = "Highly Recommended"
                    elif match_score >= 60:
                        recommendation = "Recommended"
                    elif match_score >= 40:
                        recommendation = "Neutral"
                    else:
                        recommendation = "Not Recommended"
                        
                    summary_text = text_reason
                    
                    strengths = []
                    adv_skills = [s.get("name") for s in original_cand.get("skills", []) if isinstance(s, dict) and s.get("proficiency", "").lower() in {"advanced", "expert"}]
                    if adv_skills:
                        strengths.append(f"Expertise in {', '.join(adv_skills[:3])}")
                    exp_years = db_cand.get("total_experience_years") or 0.0
                    if exp_years >= 5:
                        strengths.append(f"Has {exp_years} years of professional experience")
                    else:
                        strengths.append(f"Has {exp_years} years of experience")
                        
                    weaknesses = []
                    if is_hp:
                        weaknesses.append("Profile flagged with impossible/fraudulent data")
                    if missing_skills:
                        weaknesses.append(f"Lacks specific required skills: {', '.join(missing_skills[:2])}")
                    if not weaknesses:
                        weaknesses = ["No critical concerns identified"]

                    batch_candidates.append({
                        "job_id": new_job_id,
                        "filename": db_cand.get("filename"),
                        "name": db_cand.get("name") or "Unknown",
                        "email": db_cand.get("email"),
                        "total_experience_years": db_cand.get("total_experience_years"),
                        "skills": db_cand.get("skills", []),
                        "education": db_cand.get("education", ""),
                        "ats_score": ats_score,
                        "match_score": match_score,
                        "recommendation": recommendation,
                        "summary": summary_text[:500],
                        "strengths": strengths[:5],
                        "weaknesses": weaknesses[:5],
                        "missing_skills": missing_skills[:10],
                        "status": "Processed",
                        "error": None,
                        "raw_text": raw_text
                    })
                    total_processed += 1
                except Exception as ex:
                    logger.warning("Failed to process candidate in reranking: %s", ex)
                    total_failed += 1
                    
            if batch_candidates:
                try:
                    await hiring_store.save_bulk_candidates(batch_candidates)
                except Exception as save_ex:
                    logger.error("Failed to save rerank batch: %s", save_ex)
                await hiring_store.update_bulk_job(new_job_id, "processing", total_processed, total_failed)
                
            offset += batch_size
            
        await hiring_store.update_bulk_job(new_job_id, "completed", total_processed, total_failed)
        logger.info("Completed background re-ranking for job %s. Processed=%s", new_job_id, total_processed)
    except Exception as err:
        logger.error("Error in background re-ranking: %s", err, exc_info=True)
        await hiring_store.update_bulk_job(new_job_id, "failed", total_processed, total_failed, error=str(err))

@router.get("/bulk/jobs")
async def list_user_bulk_jobs(authorization: Optional[str] = Header(None)):
    """List all bulk shortlist jobs for the authenticated user."""
    _check_service(hiring_store, "Hiring store")
    _check_service(user_service, "User service")
    
    user_id = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
        user = await user_service.get_user_by_token(token)
        if user:
            user_id = user.get("id")
            
    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Session expired or invalid token. Please log in again."
        )
        
    jobs = await hiring_store.list_bulk_jobs(user_id)
    return jobs

@router.post("/bulk/rerank/{job_id}", response_model=BulkUploadAsyncResponse)
async def bulk_rerank(
    job_id: str,
    request: BulkRerankRequest,
    background_tasks: BackgroundTasks,
    authorization: Optional[str] = Header(None)
):
    """
    Apply a different Job Description filter to an already uploaded candidate pool.
    Duplicates the candidates under a new job_id and re-evaluates them.
    """
    _check_service(hiring_store, "Hiring store")
    _check_service(user_service, "User service")
    
    user_id = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
        user = await user_service.get_user_by_token(token)
        if user:
            user_id = user.get("id")

    if job_id in {"demo-data-pool", "demo-data-pool-all"}:
        new_job_id = "demo-data-" + str(uuid.uuid4())
        user_id = user_id or "guest-user"
        limit_val = 100000 if job_id == "demo-data-pool-all" else 10000
        DEMO_DATA_JOBS[new_job_id] = {
            "job": {
                "job_id": new_job_id,
                "title": f"Shortlist from Demo Folder ({limit_val} candidates)",
                "status": "processing",
                "total_uploaded": limit_val,
                "total_processed": 0,
                "total_failed": 0,
                "error": None,
                "user_id": user_id,
                "jd_text": request.jd_text,
                "created_at": datetime.datetime.utcnow().isoformat(),
                "updated_at": datetime.datetime.utcnow().isoformat()
            },
            "candidates": []
        }
        background_tasks.add_task(process_demo_folder_rerank_bg, new_job_id, request.jd_text, limit_val)
        return BulkUploadAsyncResponse(
            job_id=new_job_id,
            status="processing",
            total_uploaded=limit_val,
            message="Asynchronous in-memory re-ranking from demo-data folder started."
        )

    old_job = await hiring_store.get_bulk_job(job_id)
    if not old_job:
        raise HTTPException(status_code=404, detail="Original bulk job not found")

    if not user_id:
        if job_id == "default-candidates-pool" or old_job.get("user_id") in {None, "guest-user"}:
            user_id = "guest-user"
        else:
            raise HTTPException(
                status_code=401,
                detail="Session expired or invalid token. Please log in again."
            )
        
    old_job_user_id = old_job.get("user_id")
    if job_id != "default-candidates-pool" and old_job_user_id and old_job_user_id != "guest-user" and old_job_user_id != user_id:
        raise HTTPException(status_code=403, detail="Access denied to this bulk job data")
        
    new_job_id = str(uuid.uuid4())
    total_candidates = old_job.get("total_uploaded", 0)
    
    # Create the new bulk job in database
    await hiring_store.create_bulk_job(new_job_id, total_candidates, user_id=user_id, jd_text=request.jd_text)
    
    # Enqueue background task
    background_tasks.add_task(process_bulk_rerank_bg, new_job_id, job_id, request.jd_text)
    
    return BulkUploadAsyncResponse(
        job_id=new_job_id,
        status="processing",
        total_uploaded=total_candidates,
        message="Asynchronous re-ranking started successfully."
    )


async def ensure_default_candidates_seeded():
    job_id = "default-candidates-pool"
    if not hiring_store:
        logger.error("Hiring store not wired yet. Cannot ensure default candidates are seeded.")
        return
        
    try:
        job = await hiring_store.get_bulk_job(job_id)
        if job and job.get("status") == "completed":
            logger.info("Default candidate pool already seeded and completed.")
            return
        
        # Start background task to seed
        asyncio.create_task(seed_default_candidates_bg())
    except Exception as e:
        logger.error("Error checking default candidate pool: %s", e)

async def seed_default_candidates_bg():
    job_id = "default-candidates-pool"
    logger.info("Starting background seeding of default candidates pool...")
    
    # Path to candidates.jsonl
    candidates_file = BASE_DIR.parent / "data_to_test_ai" / "India_runs_data_and_ai_challenge" / "candidates.jsonl"
    if not candidates_file.exists():
        # Fallback to hardcoded absolute path just in case
        candidates_file = Path("/Users/shanikumar/Desktop/desk-26/April-26/riti/data_to_test_ai/India_runs_data_and_ai_challenge/candidates.jsonl")
        
    if not candidates_file.exists():
        logger.error("Seeding failed: candidates.jsonl not found at %s", candidates_file)
        return
        
    try:
        # Default/expected count
        total_count = 100000
        try:
            with open(candidates_file, "rb") as f:
                c = 0
                for line in f:
                    if line.strip():
                        c += 1
                total_count = c
        except Exception as ec:
            logger.warning("Could not count lines in candidates.jsonl: %s", ec)
            
        # Create/reset job
        await hiring_store.bulk_jobs.update_one(
            {"job_id": job_id},
            {"$set": {
                "job_id": job_id,
                "title": "Default Candidate Pool (candidates.jsonl)",
                "status": "processing",
                "total_uploaded": total_count,
                "total_processed": 0,
                "total_failed": 0,
                "error": None,
                "user_id": "system",
                "jd_text": "System Default Candidate Pool from candidates.jsonl",
                "created_at": datetime.datetime.utcnow().isoformat(),
                "updated_at": datetime.datetime.utcnow().isoformat()
            }},
            upsert=True
        )
        
        await hiring_store.bulk_candidates.delete_many({"job_id": job_id})
        
        # Read and insert candidates in batches of 1000
        batch = []
        batch_size = 1000
        total_processed = 0
        total_failed = 0
        
        with open(candidates_file, "r", encoding="utf-8", errors="ignore") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    cand = json.loads(line)
                    profile = cand.get("profile") or {}
                    
                    # Calculate local score (no jd yet, so jd_data is None)
                    final_score, text_reason, is_hp = calculate_candidate_score(cand)
                    match_score = final_score * 100.0
                    ats_score = final_score * 100.0
                    
                    recommendation = "Recommended"
                    if match_score >= 80:
                        recommendation = "Highly Recommended"
                    elif match_score >= 60:
                        recommendation = "Recommended"
                    elif match_score >= 40:
                        recommendation = "Neutral"
                    else:
                        recommendation = "Not Recommended"
                        
                    # Map skills
                    skills_list = []
                    for s in cand.get("skills", []):
                        if isinstance(s, dict):
                            skills_list.append(s.get("name", ""))
                        else:
                            skills_list.append(str(s))
                            
                    # Map education
                    edu_parts = []
                    for edu in cand.get("education", []):
                        if isinstance(edu, dict):
                            edu_parts.append(f"{edu.get('degree', '')} - {edu.get('institution', '')}")
                    edu_str = ", ".join(edu_parts)[:200]
                    
                    # Strengths and weaknesses
                    strengths = []
                    adv_skills = [s.get("name") for s in cand.get("skills", []) if isinstance(s, dict) and s.get("proficiency", "").lower() in {"advanced", "expert"}]
                    if adv_skills:
                        strengths.append(f"Expertise in {', '.join(adv_skills[:3])}")
                    exp_years = profile.get("years_of_experience") or 0.0
                    if exp_years >= 5:
                        strengths.append(f"Has {exp_years} years of professional experience")
                    else:
                        strengths.append(f"Has {exp_years} years of experience")
                        
                    weaknesses = []
                    if is_hp:
                        weaknesses.append("Profile flagged with impossible/fraudulent data")
                    if not weaknesses:
                        weaknesses = ["No critical concerns identified"]
                        
                    batch.append({
                        "job_id": job_id,
                        "filename": "candidates.jsonl",
                        "name": profile.get("anonymized_name") or cand.get("candidate_id") or "Unknown",
                        "email": f"{str(profile.get('anonymized_name', 'candidate')).lower().replace(' ', '.')}@example.com",
                        "total_experience_years": exp_years,
                        "skills": skills_list[:15],
                        "education": edu_str,
                        "ats_score": ats_score,
                        "match_score": match_score,
                        "recommendation": recommendation,
                        "summary": text_reason[:500],
                        "strengths": strengths[:5],
                        "weaknesses": weaknesses[:5],
                        "missing_skills": [],
                        "status": "Processed",
                        "error": None,
                        "raw_text": line
                    })
                    total_processed += 1
                except Exception as e:
                    logger.warning("Error parsing candidate line: %s", e)
                    total_failed += 1
                    
                if len(batch) >= batch_size:
                    await hiring_store.save_bulk_candidates(batch)
                    batch = []
                    await hiring_store.update_bulk_job(job_id, "processing", total_processed, total_failed)
                    # Yield control to prevent event loop blocking
                    await asyncio.sleep(0.01)
                    
            if batch:
                await hiring_store.save_bulk_candidates(batch)
                
            await hiring_store.update_bulk_job(job_id, "completed", total_processed, total_failed)
            logger.info("Successfully seeded default candidates pool. Processed: %s, Failed: %s", total_processed, total_failed)
    except Exception as err:
        logger.error("Error in background seeding default candidates pool: %s", err, exc_info=True)
        await hiring_store.update_bulk_job(job_id, "failed", total_processed, total_failed, error=str(err))
