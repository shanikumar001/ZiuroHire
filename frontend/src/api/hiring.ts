/**
 * Hiring Intelligence API Client
 *
 * All API calls for hiring features. Uses the same base request helper
 * from the existing client.ts.
 */

import type {
  ATSCheckResponse,
  AnalyticsData,
  BulkUploadResponse,
  BulkUploadAsyncResponse,
  BulkJobStatusResponse,
  BulkCandidatesPaginatedResponse,
  CandidateCompareResponse,
  CandidateRankResponse,
  InterviewQuestionsResponse,
  JobAnalyzeResponse,
  JobListItem,
  ResumeAnalyzeResponse,
  ResumeCheckResponse,
  ResumeData,
  ResumeListItem,
  ResumeUploadResponse,
  SearchResponse,
} from "@/types/hiring";

import { ApiError } from "./client";

const getApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (typeof window !== "undefined" && window.location.hostname.includes("onrender.com")) {
    return "https://ziuro-hire.onrender.com";
  }
  return envUrl || "http://localhost:8000";
};

const BASE_URL = getApiUrl();

function getStoredToken(): string | null {
  const stored = localStorage.getItem("ZiuroHire-auth");
  if (stored) {
    try {
      const parsed = JSON.parse(stored) as {
        state?: { token?: string };
      };
      return parsed?.state?.token || null;
    } catch {
      return null;
    }
  }
  return null;
}

// ─── Generic Fetch Helper (JSON) ────────────────────────────────────────────

async function hiringRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  const { method = "GET", body, timeoutMs = 60000 } = options;

  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      let detail = `Request failed (${response.status})`;
      try {
        const errBody = await response.json();
        if (typeof errBody.detail === "string") {
          detail = errBody.detail;
        } else if (Array.isArray(errBody.detail)) {
          detail = errBody.detail
            .map((err: any) => err.msg || JSON.stringify(err))
            .join(", ");
        } else if (errBody.detail && typeof errBody.detail === "object") {
          detail = JSON.stringify(errBody.detail);
        } else if (typeof errBody.message === "string") {
          detail = errBody.message;
        }
      } catch {
        // ignore
      }
      throw new ApiError(response.status, detail);
    }

    const text = await response.text();
    if (!text) return {} as T;
    return JSON.parse(text) as T;
  } catch (e) {
    clearTimeout(timeout);
    if (e instanceof ApiError) throw e;
    if ((e as Error).name === "AbortError") {
      throw new ApiError(408, "Request timed out. Please try again.");
    }
    throw new ApiError(0, (e as Error).message || "Network error");
  }
}

// ─── Resume Upload (FormData) ────────────────────────────────────────────────

export async function apiUploadResume(
  file: File,
  onProgress?: (pct: number) => void,
): Promise<ResumeUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000); // 2 min for upload + AI parse

  try {
    const response = await fetch(`${BASE_URL}/resume/upload`, {
      method: "POST",
      headers,
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeout);

    // Simulate progress (fetch doesn't support real upload progress natively)
    onProgress?.(100);

    if (!response.ok) {
      let detail = `Upload failed (${response.status})`;
      try {
        const errBody = await response.json();
        if (typeof errBody.detail === "string") {
          detail = errBody.detail;
        } else if (Array.isArray(errBody.detail)) {
          detail = errBody.detail
            .map((err: any) => err.msg || JSON.stringify(err))
            .join(", ");
        } else if (errBody.detail && typeof errBody.detail === "object") {
          detail = JSON.stringify(errBody.detail);
        } else if (typeof errBody.message === "string") {
          detail = errBody.message;
        }
      } catch {
        // ignore
      }
      throw new ApiError(response.status, detail);
    }

    return (await response.json()) as ResumeUploadResponse;
  } catch (e) {
    clearTimeout(timeout);
    if (e instanceof ApiError) throw e;
    if ((e as Error).name === "AbortError") {
      throw new ApiError(408, "Upload timed out. Please try again.");
    }
    throw new ApiError(0, (e as Error).message || "Network error");
  }
}

// ─── Resume Endpoints ────────────────────────────────────────────────────────

export function apiAnalyzeResume(resumeId: string) {
  return hiringRequest<ResumeAnalyzeResponse>("/resume/analyze", {
    method: "POST",
    body: { resume_id: resumeId },
  });
}

export function apiCheckATS(resumeId: string, jobId?: string) {
  return hiringRequest<ATSCheckResponse>("/resume/ats", {
    method: "POST",
    body: { resume_id: resumeId, job_id: jobId || undefined },
  });
}

export function apiGetResume(resumeId: string) {
  return hiringRequest<ResumeData>(`/resumes/${resumeId}`);
}

export function apiListResumes(own = false) {
  return hiringRequest<{ resumes: ResumeListItem[]; total: number }>(
    `/resumes${own ? "?own=true" : ""}`,
  );
}

export function apiDeleteResumeImage(resumeId: string) {
  return hiringRequest<{ message: string; resume_id: string }>(
    `/resume/${resumeId}/image`,
    { method: "DELETE" },
  );
}

// ─── Job Endpoints ───────────────────────────────────────────────────────────

export function apiAnalyzeJob(text: string) {
  return hiringRequest<JobAnalyzeResponse>("/job/analyze", {
    method: "POST",
    body: { text },
  });
}

export function apiListJobs() {
  return hiringRequest<{ jobs: JobListItem[]; total: number }>("/jobs");
}

export function apiGetJob(jobId: string) {
  return hiringRequest<Record<string, unknown>>(`/jobs/${jobId}`);
}

// ─── Candidate Endpoints ─────────────────────────────────────────────────────

export function apiRankCandidates(jobId: string, resumeIds?: string[]) {
  return hiringRequest<CandidateRankResponse>("/candidate/rank", {
    method: "POST",
    body: { job_id: jobId, resume_ids: resumeIds || undefined },
    timeoutMs: 120000, // Ranking can take a while with multiple candidates
  });
}

export function apiCompareCandidates(
  resumeIdA: string,
  resumeIdB: string,
  jobId?: string,
) {
  return hiringRequest<CandidateCompareResponse>("/candidate/compare", {
    method: "POST",
    body: {
      resume_id_a: resumeIdA,
      resume_id_b: resumeIdB,
      job_id: jobId || undefined,
    },
  });
}

// ─── Interview Endpoints ─────────────────────────────────────────────────────

export function apiGenerateQuestions(resumeId: string, jobId?: string) {
  return hiringRequest<InterviewQuestionsResponse>("/interview/questions", {
    method: "POST",
    body: { resume_id: resumeId, job_id: jobId || undefined },
  });
}

// ─── Search Endpoints ────────────────────────────────────────────────────────

export function apiSearchCandidates(query: string) {
  return hiringRequest<SearchResponse>("/search", {
    method: "POST",
    body: { query },
  });
}

// ─── Analytics Endpoints ─────────────────────────────────────────────────────

export function apiGetAnalytics(personal = true) {
  return hiringRequest<AnalyticsData>(`/analytics?personal=${personal}`);
}

// ─── Resume Check (Workflow 1 — Job Seekers) ─────────────────────────────────

export async function apiResumeCheck(
  file: File,
  jdText?: string,
  onProgress?: (pct: number) => void,
): Promise<ResumeCheckResponse> {
  const formData = new FormData();
  formData.append("file", file);
  if (jdText && jdText.trim()) {
    formData.append("jd_text", jdText);
  }

  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 180000); // 3 min

  try {
    const response = await fetch(`${BASE_URL}/resume/check`, {
      method: "POST",
      headers,
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeout);
    onProgress?.(100);

    if (!response.ok) {
      let detail = `Check failed (${response.status})`;
      try {
        const errBody = await response.json();
        if (typeof errBody.detail === "string") detail = errBody.detail;
      } catch { /* ignore */ }
      throw new ApiError(response.status, detail);
    }

    return (await response.json()) as ResumeCheckResponse;
  } catch (e) {
    clearTimeout(timeout);
    if (e instanceof ApiError) throw e;
    if ((e as Error).name === "AbortError") {
      throw new ApiError(408, "Request timed out. Please try again.");
    }
    throw new ApiError(0, (e as Error).message || "Network error");
  }
}

// ─── Bulk Upload (Workflow 3 — HR Teams) ─────────────────────────────────────

export async function apiBulkUpload(
  files: File[],
  jdText?: string,
  maxCandidates?: string,
  onProgress?: (pct: number) => void,
): Promise<BulkUploadAsyncResponse> {
  const formData = new FormData();
  for (const file of files) {
    let fileToUpload = file;
    const nameLower = file.name.toLowerCase();
    if (nameLower.endsWith(".csv") || nameLower.endsWith(".tsv")) {
      fileToUpload = new File([file], file.name, { type: "text/plain" });
    }
    formData.append("files", fileToUpload);
  }
  if (jdText && jdText.trim()) {
    formData.append("jd_text", jdText);
  }
  if (maxCandidates && maxCandidates.trim()) {
    formData.append("max_candidates", maxCandidates);
  }

  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  // Long timeout for bulk: 10 min
  const timeout = setTimeout(() => controller.abort(), 600000);

  try {
    const response = await fetch(`${BASE_URL}/bulk/upload`, {
      method: "POST",
      headers,
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeout);
    onProgress?.(100);

    if (!response.ok) {
      let detail = `Bulk upload failed (${response.status})`;
      try {
        const errBody = await response.json();
        if (typeof errBody.detail === "string") detail = errBody.detail;
      } catch { /* ignore */ }
      throw new ApiError(response.status, detail);
    }

    return (await response.json()) as BulkUploadAsyncResponse;
  } catch (e) {
    clearTimeout(timeout);
    if (e instanceof ApiError) throw e;
    if ((e as Error).name === "AbortError") {
      throw new ApiError(408, "Bulk processing timed out. Try fewer files.");
    }
    throw new ApiError(0, (e as Error).message || "Network error");
  }
}

export async function apiGetBulkStatus(jobId: string): Promise<BulkJobStatusResponse> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}/bulk/status/${jobId}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new ApiError(response.status, `Failed to get status for job ${jobId}`);
  }

  return (await response.json()) as BulkJobStatusResponse;
}

export async function apiGetBulkCandidates(
  jobId: string,
  limit: number = 10,
  offset: number = 0,
  sortBy: string = "match_score",
  sortDir: string = "desc"
): Promise<BulkCandidatesPaginatedResponse> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const queryParams = new URLSearchParams({
    limit: limit.toString(),
    offset: offset.toString(),
    sort_by: sortBy,
    sort_dir: sortDir,
  });

  const response = await fetch(`${BASE_URL}/bulk/candidates/${jobId}?${queryParams}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new ApiError(response.status, `Failed to fetch candidates for job ${jobId}`);
  }

  return (await response.json()) as BulkCandidatesPaginatedResponse;
}

export async function apiDownloadBulkCandidatesExcel(jobId: string, limit?: number): Promise<Blob> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const queryParams = limit ? `?limit=${limit}` : "";
  const response = await fetch(`${BASE_URL}/bulk/export/excel/${jobId}${queryParams}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new ApiError(response.status, "Failed to download Excel report");
  }

  return response.blob();
}

export async function apiGetBulkJobs(): Promise<BulkJobStatusResponse[]> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}/bulk/jobs`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new ApiError(response.status, "Failed to fetch bulk jobs");
  }

  return (await response.json()) as BulkJobStatusResponse[];
}

export async function apiBulkRerank(jobId: string, jdText: string): Promise<BulkUploadAsyncResponse> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}/bulk/rerank/${jobId}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ jd_text: jdText }),
  });

  if (!response.ok) {
    throw new ApiError(response.status, "Failed to initiate re-ranking");
  }

  return (await response.json()) as BulkUploadAsyncResponse;
}

