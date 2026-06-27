"""
HIRING INTELLIGENCE MODELS
==========================

Pydantic models for every hiring-related entity. These are used by agents,
services, and API endpoints. All fields have sensible defaults so partial
results from the LLM don't break serialization.
"""

from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from enum import Enum


# ==============================================================================
# ENUMS
# ==============================================================================

class HiringVerdict(str, Enum):
    """Possible hiring recommendation outcomes."""
    STRONG_HIRE = "Strong Hire"
    HIRE = "Hire"
    CONSIDER = "Consider"
    REJECT = "Reject"


# ==============================================================================
# RESUME DATA
# ==============================================================================

class SkillItem(BaseModel):
    """A single skill with optional proficiency level."""
    name: str
    proficiency: Optional[str] = None  # e.g. "Expert", "Intermediate", "Beginner"
    years: Optional[float] = None


class ExperienceItem(BaseModel):
    """A single work experience entry."""
    title: str = ""
    company: str = ""
    location: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    duration: Optional[str] = None
    description: str = ""
    highlights: List[str] = Field(default_factory=list)


class EducationItem(BaseModel):
    """A single education entry."""
    degree: str = ""
    institution: str = ""
    location: Optional[str] = None
    year: Optional[str] = None
    gpa: Optional[str] = None
    field_of_study: Optional[str] = None


class ProjectItem(BaseModel):
    """A single project entry."""
    name: str = ""
    description: str = ""
    technologies: List[str] = Field(default_factory=list)
    url: Optional[str] = None


class CertificationItem(BaseModel):
    """A single certification entry."""
    name: str = ""
    issuer: Optional[str] = None
    date: Optional[str] = None
    expiry: Optional[str] = None


class AchievementItem(BaseModel):
    """A single achievement entry."""
    description: str = ""
    category: Optional[str] = None  # e.g. "Award", "Recognition", "Metric"


class ResumeData(BaseModel):
    """
    Structured resume data extracted by the Resume Intelligence Agent.
    All fields are optional/defaulted so partial LLM output is still valid.
    """
    id: Optional[str] = None
    filename: Optional[str] = None
    raw_text: str = ""
    name: str = ""
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin: Optional[str] = None
    github: Optional[str] = None
    portfolio: Optional[str] = None
    summary: str = ""
    total_experience_years: Optional[float] = None
    skills: List[SkillItem] = Field(default_factory=list)
    experience: List[ExperienceItem] = Field(default_factory=list)
    education: List[EducationItem] = Field(default_factory=list)
    projects: List[ProjectItem] = Field(default_factory=list)
    certifications: List[CertificationItem] = Field(default_factory=list)
    achievements: List[AchievementItem] = Field(default_factory=list)
    leadership: List[str] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    created_at: Optional[str] = None


# ==============================================================================
# JOB DESCRIPTION DATA
# ==============================================================================

class JobDescriptionData(BaseModel):
    """
    Structured job description data extracted by the JD Intelligence Agent.
    """
    id: Optional[str] = None
    raw_text: str = ""
    role: str = ""
    company: Optional[str] = None
    location: Optional[str] = None
    experience_required: Optional[str] = None
    seniority: Optional[str] = None  # e.g. "Senior", "Mid", "Junior", "Lead"
    required_skills: List[str] = Field(default_factory=list)
    preferred_skills: List[str] = Field(default_factory=list)
    responsibilities: List[str] = Field(default_factory=list)
    education_required: Optional[str] = None
    soft_skills: List[str] = Field(default_factory=list)
    industry: Optional[str] = None
    salary_range: Optional[str] = None
    job_type: Optional[str] = None  # e.g. "Full-time", "Contract"
    created_at: Optional[str] = None


# ==============================================================================
# CANDIDATE RANKING
# ==============================================================================

class RankingFactors(BaseModel):
    """Individual ranking factor scores (0-100)."""
    skill_match: float = 0.0
    experience_match: float = 0.0
    project_similarity: float = 0.0
    leadership: float = 0.0
    certifications: float = 0.0
    career_growth: float = 0.0
    communication: float = 0.0
    ai_confidence: float = 0.0


class CandidateRanking(BaseModel):
    """Ranking result for a single candidate against a job description."""
    resume_id: str
    candidate_name: str = ""
    rank: int = 0
    overall_score: float = 0.0
    factors: RankingFactors = Field(default_factory=RankingFactors)
    summary: str = ""
    verdict: HiringVerdict = HiringVerdict.CONSIDER


# ==============================================================================
# ATS RESULT
# ==============================================================================

class ATSResult(BaseModel):
    """ATS compatibility check result."""
    resume_id: Optional[str] = None
    score: float = 0.0  # 0-100
    missing_keywords: List[str] = Field(default_factory=list)
    formatting_issues: List[str] = Field(default_factory=list)
    resume_quality: str = ""
    resume_completeness: str = ""
    suggestions: List[str] = Field(default_factory=list)
    improvement_recommendations: List[str] = Field(default_factory=list)


# ==============================================================================
# RESUME SUMMARY
# ==============================================================================

class ResumeSummary(BaseModel):
    """AI-generated resume summary."""
    resume_id: Optional[str] = None
    professional_summary: str = ""
    strengths: List[str] = Field(default_factory=list)
    weaknesses: List[str] = Field(default_factory=list)
    career_highlights: List[str] = Field(default_factory=list)
    growth_potential: str = ""
    leadership_summary: str = ""
    technical_summary: str = ""
    communication_summary: str = ""


# ==============================================================================
# INTERVIEW QUESTIONS
# ==============================================================================

class QuestionItem(BaseModel):
    """A single interview question."""
    question: str = ""
    difficulty: Optional[str] = None  # "Easy", "Medium", "Hard"
    context: Optional[str] = None     # Why this question was chosen


class InterviewQuestions(BaseModel):
    """Categorized interview questions personalized to resume + JD."""
    resume_id: Optional[str] = None
    job_id: Optional[str] = None
    technical: List[QuestionItem] = Field(default_factory=list)
    behavioral: List[QuestionItem] = Field(default_factory=list)
    coding: List[QuestionItem] = Field(default_factory=list)
    system_design: List[QuestionItem] = Field(default_factory=list)
    hr: List[QuestionItem] = Field(default_factory=list)


# ==============================================================================
# CANDIDATE COMPARISON
# ==============================================================================

class ComparisonDimension(BaseModel):
    """One dimension of comparison between two candidates."""
    dimension: str = ""
    candidate_a: str = ""
    candidate_b: str = ""
    winner: Optional[str] = None  # "A", "B", or "Tie"


class RadarChartPoint(BaseModel):
    """Single data point for radar chart visualization."""
    category: str = ""
    candidate_a_score: float = 0.0
    candidate_b_score: float = 0.0


class CandidateComparison(BaseModel):
    """Side-by-side comparison of two candidates."""
    resume_a_id: str = ""
    resume_b_id: str = ""
    candidate_a_name: str = ""
    candidate_b_name: str = ""
    comparison_table: List[ComparisonDimension] = Field(default_factory=list)
    skill_comparison: str = ""
    experience_comparison: str = ""
    education_comparison: str = ""
    strength_comparison: str = ""
    weakness_comparison: str = ""
    hiring_recommendation: str = ""
    radar_chart_data: List[RadarChartPoint] = Field(default_factory=list)


# ==============================================================================
# SKILL GAP ANALYSIS
# ==============================================================================

class SkillGapAnalysis(BaseModel):
    """Skill gap analysis: resume vs job description."""
    resume_id: Optional[str] = None
    job_id: Optional[str] = None
    matched_skills: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    recommended_skills: List[str] = Field(default_factory=list)
    learning_roadmap: List[str] = Field(default_factory=list)
    match_percentage: float = 0.0


# ==============================================================================
# HIRING RECOMMENDATION
# ==============================================================================

class HiringRecommendation(BaseModel):
    """Final hiring recommendation with reasoning."""
    resume_id: Optional[str] = None
    job_id: Optional[str] = None
    verdict: HiringVerdict = HiringVerdict.CONSIDER
    confidence: float = 0.0  # 0-100
    reasoning: str = ""
    key_strengths: List[str] = Field(default_factory=list)
    concerns: List[str] = Field(default_factory=list)
    interview_focus_areas: List[str] = Field(default_factory=list)
