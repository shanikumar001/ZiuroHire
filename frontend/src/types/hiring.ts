/**
 * Hiring Intelligence Types
 *
 * TypeScript interfaces matching the backend hiring models and schemas.
 */

// ─── Skill & Experience Items ────────────────────────────────────────────────

export interface SkillItem {
  name: string;
  proficiency?: string | null;
  years?: number | null;
}

export interface ExperienceItem {
  title: string;
  company: string;
  location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  duration?: string | null;
  description: string;
  highlights: string[];
}

export interface EducationItem {
  degree: string;
  institution: string;
  location?: string | null;
  year?: string | null;
  gpa?: string | null;
  field_of_study?: string | null;
}

export interface ProjectItem {
  name: string;
  description: string;
  technologies: string[];
  url?: string | null;
}

export interface CertificationItem {
  name: string;
  issuer?: string | null;
  date?: string | null;
  expiry?: string | null;
}

export interface AchievementItem {
  description: string;
  category?: string | null;
}

// ─── Resume Data ─────────────────────────────────────────────────────────────

export interface ResumeData {
  id?: string | null;
  filename?: string | null;
  raw_text: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  location?: string | null;
  linkedin?: string | null;
  github?: string | null;
  portfolio?: string | null;
  summary: string;
  total_experience_years?: number | null;
  skills: SkillItem[];
  experience: ExperienceItem[];
  education: EducationItem[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
  achievements: AchievementItem[];
  leadership: string[];
  languages: string[];
  created_at?: string | null;
  profile_image?: string | null;
  profile_image_mime?: string | null;
}

// ─── Job Description Data ────────────────────────────────────────────────────

export interface JobDescriptionData {
  id?: string | null;
  raw_text: string;
  role: string;
  company?: string | null;
  location?: string | null;
  experience_required?: string | null;
  seniority?: string | null;
  required_skills: string[];
  preferred_skills: string[];
  responsibilities: string[];
  education_required?: string | null;
  soft_skills: string[];
  industry?: string | null;
  salary_range?: string | null;
  job_type?: string | null;
  created_at?: string | null;
}

// ─── Ranking ─────────────────────────────────────────────────────────────────

export interface RankingFactors {
  skill_match: number;
  experience_match: number;
  project_similarity: number;
  leadership: number;
  certifications: number;
  career_growth: number;
  communication: number;
  ai_confidence: number;
}

export interface CandidateRanking {
  resume_id: string;
  candidate_name: string;
  rank: number;
  overall_score: number;
  factors: RankingFactors;
  summary: string;
  verdict: string;
}

// ─── ATS Result ──────────────────────────────────────────────────────────────

export interface ATSResult {
  resume_id?: string | null;
  score: number;
  missing_keywords: string[];
  formatting_issues: string[];
  resume_quality: string;
  resume_completeness: string;
  suggestions: string[];
  improvement_recommendations: string[];
}

// ─── Resume Summary ──────────────────────────────────────────────────────────

export interface ResumeSummary {
  resume_id?: string | null;
  professional_summary: string;
  strengths: string[];
  weaknesses: string[];
  career_highlights: string[];
  growth_potential: string;
  leadership_summary: string;
  technical_summary: string;
  communication_summary: string;
}

// ─── Interview Questions ─────────────────────────────────────────────────────

export interface QuestionItem {
  question: string;
  difficulty?: string | null;
  context?: string | null;
}

export interface InterviewQuestions {
  resume_id?: string | null;
  job_id?: string | null;
  technical: QuestionItem[];
  behavioral: QuestionItem[];
  coding: QuestionItem[];
  system_design: QuestionItem[];
  hr: QuestionItem[];
}

// ─── Candidate Comparison ────────────────────────────────────────────────────

export interface ComparisonDimension {
  dimension: string;
  candidate_a: string;
  candidate_b: string;
  winner?: string | null;
}

export interface RadarChartPoint {
  category: string;
  candidate_a_score: number;
  candidate_b_score: number;
}

export interface CandidateComparison {
  resume_a_id: string;
  resume_b_id: string;
  candidate_a_name: string;
  candidate_b_name: string;
  comparison_table: ComparisonDimension[];
  skill_comparison: string;
  experience_comparison: string;
  education_comparison: string;
  strength_comparison: string;
  weakness_comparison: string;
  hiring_recommendation: string;
  radar_chart_data: RadarChartPoint[];
}

// ─── Skill Gap Analysis ──────────────────────────────────────────────────────

export interface SkillGapAnalysis {
  resume_id?: string | null;
  job_id?: string | null;
  matched_skills: string[];
  missing_skills: string[];
  recommended_skills: string[];
  learning_roadmap: string[];
  match_percentage: number;
}

// ─── Hiring Recommendation ───────────────────────────────────────────────────

export interface HiringRecommendation {
  resume_id?: string | null;
  job_id?: string | null;
  verdict: string;
  confidence: number;
  reasoning: string;
  key_strengths: string[];
  concerns: string[];
  interview_focus_areas: string[];
}

// ─── API Response Types ──────────────────────────────────────────────────────

export interface ResumeUploadResponse {
  message: string;
  resume_id: string;
  resume_data: ResumeData;
}

export interface ResumeAnalyzeResponse {
  resume_id: string;
  resume_data: ResumeData;
  summary: ResumeSummary;
}

export interface ATSCheckResponse {
  resume_id: string;
  ats_result: ATSResult;
}

export interface JobAnalyzeResponse {
  message: string;
  job_id: string;
  job_data: JobDescriptionData;
}

export interface CandidateRankResponse {
  job_id: string;
  rankings: CandidateRanking[];
  total_candidates: number;
}

export interface CandidateCompareResponse {
  comparison: CandidateComparison;
}

export interface InterviewQuestionsResponse {
  questions: InterviewQuestions;
}

export interface SearchResultItem {
  resume_id: string;
  candidate_name: string;
  match_score: number;
  reason: string;
  skills_matched: string[];
}

export interface SearchResponse {
  query: string;
  results: SearchResultItem[];
  total: number;
}

// ─── Comprehensive Resume Check (Workflow 1) ─────────────────────────────────

export interface ResumeCheckResponse {
  resume_id: string;
  resume_data: ResumeData;
  ats_result?: ATSResult | null;
  summary?: ResumeSummary | null;
  skill_gap?: SkillGapAnalysis | null;
  recommendation?: HiringRecommendation | null;
}

// ─── Bulk Upload (Workflow 3) ────────────────────────────────────────────────

export interface BulkCandidateResult {
  filename: string;
  name: string;
  email?: string | null;
  total_experience_years?: number | null;
  skills: string[];
  education: string;
  ats_score: number;
  match_score: number;
  recommendation: string;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missing_skills: string[];
  status: string;
  error?: string | null;
}

export interface BulkUploadResponse {
  message: string;
  total_uploaded: number;
  total_processed: number;
  total_failed: number;
  candidates: BulkCandidateResult[];
}

export interface BulkUploadAsyncResponse {
  job_id: string;
  status: string;
  total_uploaded: number;
  message: string;
}

export interface BulkJobStatusResponse {
  job_id: string;
  status: string;
  total_uploaded: number;
  total_processed: number;
  total_failed: number;
  error?: string | null;
  created_at: string;
  updated_at: string;
  title?: string;
  user_id?: string;
  jd_text?: string;
}

export interface BulkCandidatesPaginatedResponse {
  candidates: BulkCandidateResult[];
  total: number;
  limit: number;
  offset: number;
}


// ─── Analytics ───────────────────────────────────────────────────────────────

export interface SkillDistribution {
  skill: string;
  count: number;
}

export interface ExperienceDistribution {
  range: string;
  count: number;
}

export interface EducationDistribution {
  level: string;
  count: number;
}

export interface HiringFunnelStage {
  stage: string;
  count: number;
}

export interface RecentActivityItem {
  type: string;
  description: string;
  timestamp: string;
  resume_id?: string | null;
}

export interface AnalyticsData {
  total_candidates: number;
  total_jobs: number;
  total_matches: number;
  average_ats_score: number;
  total_interviews: number;
  total_searches: number;
  total_ats_checks: number;
  hiring_rate: number;
  interview_conversion: number;
  user_name: string;
  skill_distribution: SkillDistribution[];
  experience_distribution: ExperienceDistribution[];
  education_distribution: EducationDistribution[];
  top_skills: SkillDistribution[];
  hiring_funnel: HiringFunnelStage[];
  recent_activity: RecentActivityItem[];
  recent_resumes: RecentResumeItem[];
  active_jobs: ActiveJobItem[];
  top_candidates: TopCandidateItem[];
  ai_insights: AIInsightItem[];
  recruiter_leaderboard: RecruiterLeaderboardItem[];
  upload_trend: UploadTrendItem[];
  system_status: SystemStatusItem[];
}

export interface RecentResumeItem {
  resume_id: string;
  name: string;
  role: string;
  ats_score: number;
  match: number;
  status: string;
  updated_at: string;
  skills_count: number;
}

export interface ActiveJobItem {
  job_id: string;
  role: string;
  company: string;
  candidates: number;
  top_match: number;
  interviews: number;
  created_at: string;
}

export interface TopCandidateItem {
  resume_id: string;
  name: string;
  match: number;
  ats_score: number;
  experience: number;
  skills: string[];
  recommendation: string;
}

export interface AIInsightItem {
  text: string;
  insight_type: string;
  change: number;
}

export interface RecruiterLeaderboardItem {
  name: string;
  reviewed: number;
  interviews: number;
  offers: number;
  hires: number;
  avg_score: number;
}

export interface UploadTrendItem {
  date: string;
  count: number;
}

export interface SystemStatusItem {
  service: string;
  status: string;
}

// ─── Resume/Job Listing ──────────────────────────────────────────────────────

export interface ResumeListItem {
  id: string;
  name: string;
  email?: string | null;
  filename?: string | null;
  total_experience_years?: number | null;
  skills_count: number;
  created_at?: string | null;
}

export interface JobListItem {
  id: string;
  role: string;
  company?: string | null;
  seniority?: string | null;
  required_skills_count: number;
  created_at?: string | null;
}
