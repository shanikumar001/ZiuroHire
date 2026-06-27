"""
HIRING INTELLIGENCE SCHEMAS
============================

Request/Response schemas for all hiring API endpoints. These are used by
FastAPI for automatic validation, serialization, and OpenAPI documentation.
"""

from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

from app.models.hiring_models import (
    ResumeData,
    JobDescriptionData,
    CandidateRanking,
    ATSResult,
    ResumeSummary,
    InterviewQuestions,
    CandidateComparison,
    SkillGapAnalysis,
    HiringRecommendation,
)


# ==============================================================================
# RESUME ENDPOINTS
# ==============================================================================

class ResumeUploadResponse(BaseModel):
    """Response after uploading and parsing a resume."""
    message: str = "Resume uploaded and parsed successfully"
    resume_id: str
    resume_data: ResumeData


class ResumeAnalyzeRequest(BaseModel):
    """Request to analyze a stored resume."""
    resume_id: str


class ResumeAnalyzeResponse(BaseModel):
    """Full resume analysis result."""
    resume_id: str
    resume_data: ResumeData
    summary: ResumeSummary
    skill_gap: Optional[SkillGapAnalysis] = None
    recommendation: Optional[HiringRecommendation] = None


# ==============================================================================
# COMPREHENSIVE RESUME CHECK (Workflow 1 — Job Seekers)
# ==============================================================================

class ResumeCheckResponse(BaseModel):
    """Comprehensive single-resume analysis result for job seekers.
    Chains: parse → ATS → summary → skill gap → recommendation."""
    resume_id: str
    resume_data: ResumeData
    ats_result: Optional[ATSResult] = None
    summary: Optional[ResumeSummary] = None
    skill_gap: Optional[SkillGapAnalysis] = None
    recommendation: Optional[HiringRecommendation] = None


# ==============================================================================
# BULK UPLOAD (Workflow 3 — HR Teams)
# ==============================================================================

class BulkCandidateResult(BaseModel):
    """Result for a single candidate in bulk upload processing."""
    filename: str = ""
    name: str = "Unknown"
    email: Optional[str] = None
    total_experience_years: Optional[float] = None
    skills: List[str] = Field(default_factory=list)
    education: str = ""
    ats_score: float = 0.0
    match_score: float = 0.0
    recommendation: str = ""
    summary: str = ""
    strengths: List[str] = Field(default_factory=list)
    weaknesses: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    status: str = "Processed"
    error: Optional[str] = None


class BulkUploadResponse(BaseModel):
    """Response from bulk resume upload — nothing stored permanently."""
    message: str = "Bulk processing complete"
    total_uploaded: int = 0
    total_processed: int = 0
    total_failed: int = 0
    candidates: List[BulkCandidateResult] = Field(default_factory=list)


# ==============================================================================
# ATS ENDPOINTS
# ==============================================================================

class ATSCheckRequest(BaseModel):
    """Request for ATS compatibility check."""
    resume_id: str
    job_id: Optional[str] = None  # If provided, checks against JD keywords


class ATSCheckResponse(BaseModel):
    """ATS check result."""
    resume_id: str
    ats_result: ATSResult


# ==============================================================================
# JOB DESCRIPTION ENDPOINTS
# ==============================================================================

class JobAnalyzeRequest(BaseModel):
    """Request to analyze a job description."""
    text: str = Field(..., min_length=10, max_length=50_000)


class JobAnalyzeResponse(BaseModel):
    """Parsed job description result."""
    message: str = "Job description analyzed successfully"
    job_id: str
    job_data: JobDescriptionData


# ==============================================================================
# CANDIDATE RANKING ENDPOINTS
# ==============================================================================

class CandidateRankRequest(BaseModel):
    """Request to rank candidates against a job."""
    job_id: str
    resume_ids: Optional[List[str]] = None  # If None, rank all stored resumes


class CandidateRankResponse(BaseModel):
    """Ranked candidates result."""
    job_id: str
    rankings: List[CandidateRanking]
    total_candidates: int = 0


# ==============================================================================
# CANDIDATE COMPARISON ENDPOINTS
# ==============================================================================

class CandidateCompareRequest(BaseModel):
    """Request to compare two candidates."""
    resume_id_a: str
    resume_id_b: str
    job_id: Optional[str] = None


class CandidateCompareResponse(BaseModel):
    """Comparison result."""
    comparison: CandidateComparison


# ==============================================================================
# INTERVIEW QUESTION ENDPOINTS
# ==============================================================================

class InterviewQuestionsRequest(BaseModel):
    """Request to generate interview questions."""
    resume_id: str
    job_id: Optional[str] = None


class InterviewQuestionsResponse(BaseModel):
    """Generated interview questions."""
    questions: InterviewQuestions


# ==============================================================================
# SEARCH ENDPOINTS
# ==============================================================================

class SearchRequest(BaseModel):
    """Natural language search request."""
    query: str = Field(..., min_length=1, max_length=1000)


class SearchResultItem(BaseModel):
    """A single search result."""
    resume_id: str
    candidate_name: str = ""
    match_score: float = 0.0
    reason: str = ""
    skills_matched: List[str] = Field(default_factory=list)


class SearchResponse(BaseModel):
    """Search results."""
    query: str
    results: List[SearchResultItem] = Field(default_factory=list)
    total: int = 0


# ==============================================================================
# ANALYTICS ENDPOINTS
# ==============================================================================

class SkillDistribution(BaseModel):
    """Skill with count for distribution chart."""
    skill: str
    count: int


class ExperienceDistribution(BaseModel):
    """Experience range with count."""
    range: str
    count: int


class EducationDistribution(BaseModel):
    """Education level with count."""
    level: str
    count: int


class HiringFunnelStage(BaseModel):
    """Hiring funnel stage."""
    stage: str
    count: int


class RecentActivityItem(BaseModel):
    """A recent activity entry."""
    type: str  # "upload", "analysis", "ats_check", "ranking", etc.
    description: str
    timestamp: str
    resume_id: Optional[str] = None


class RecentResumeItem(BaseModel):
    """A resume row for the analyses table."""
    resume_id: str
    name: str = "Unknown"
    role: str = ""
    ats_score: float = 0.0
    match: float = 0.0
    status: str = "Uploaded"
    updated_at: str = ""
    skills_count: int = 0


class ActiveJobItem(BaseModel):
    """A job card item."""
    job_id: str
    role: str = "Unknown"
    company: str = ""
    candidates: int = 0
    top_match: float = 0.0
    interviews: int = 0
    created_at: str = ""


class TopCandidateItem(BaseModel):
    """A top candidate recommendation card."""
    resume_id: str
    name: str = "Unknown"
    match: float = 0.0
    ats_score: float = 0.0
    experience: float = 0.0
    skills: List[str] = Field(default_factory=list)
    recommendation: str = ""


class AIInsightItem(BaseModel):
    """An AI-generated insight card."""
    text: str
    insight_type: str = "trend"  # trend, warning, success, info
    change: float = 0.0


class RecruiterLeaderboardItem(BaseModel):
    """A row in the recruiter leaderboard."""
    name: str
    reviewed: int = 0
    interviews: int = 0
    offers: int = 0
    hires: int = 0
    avg_score: float = 0.0


class UploadTrendItem(BaseModel):
    """Upload trend time-series data point."""
    date: str
    count: int = 0


class SystemStatusItem(BaseModel):
    """A system service health indicator."""
    service: str
    status: str = "healthy"  # healthy, warning, offline


class AnalyticsResponse(BaseModel):
    """Dashboard analytics data."""
    # Core KPIs
    total_candidates: int = 0
    total_jobs: int = 0
    total_matches: int = 0
    average_ats_score: float = 0.0
    total_interviews: int = 0
    total_searches: int = 0
    total_ats_checks: int = 0
    hiring_rate: float = 0.0
    interview_conversion: float = 0.0

    # User context
    user_name: str = ""

    # Distributions & charts
    skill_distribution: List[SkillDistribution] = Field(default_factory=list)
    experience_distribution: List[ExperienceDistribution] = Field(default_factory=list)
    education_distribution: List[EducationDistribution] = Field(default_factory=list)
    top_skills: List[SkillDistribution] = Field(default_factory=list)
    hiring_funnel: List[HiringFunnelStage] = Field(default_factory=list)
    recent_activity: List[RecentActivityItem] = Field(default_factory=list)

    # New dashboard sections
    recent_resumes: List[RecentResumeItem] = Field(default_factory=list)
    active_jobs: List[ActiveJobItem] = Field(default_factory=list)
    top_candidates: List[TopCandidateItem] = Field(default_factory=list)
    ai_insights: List[AIInsightItem] = Field(default_factory=list)
    recruiter_leaderboard: List[RecruiterLeaderboardItem] = Field(default_factory=list)
    upload_trend: List[UploadTrendItem] = Field(default_factory=list)
    system_status: List[SystemStatusItem] = Field(default_factory=list)


class BulkUploadAsyncResponse(BaseModel):
    """Response from starting async bulk upload."""
    job_id: str
    status: str
    total_uploaded: int
    message: str = "Asynchronous processing started"


class BulkJobStatusResponse(BaseModel):
    """Status details of a bulk shortlist processing job."""
    job_id: str
    status: str
    total_uploaded: int
    total_processed: int
    total_failed: int
    error: Optional[str] = None
    created_at: str
    updated_at: str


class BulkCandidatesPaginatedResponse(BaseModel):
    """Paginated candidates result response."""
    candidates: List[BulkCandidateResult]
    total: int
    limit: int
    offset: int

