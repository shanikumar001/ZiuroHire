/**
 * API Client — Central fetch wrapper for the Python ZiuroHire backend.
 *
 * All API calls go through this module. It handles:
 * - Base URL from VITE_API_URL env variable
 * - Auto-attaching Authorization Bearer token
 * - Error handling with friendly messages
 * - Request timeout (30s general, 60s for chat/realtime)
 * - JSON serialization/parsing
 */

const getApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (typeof window !== "undefined" && window.location.hostname.includes("onrender.com")) {
    return "https://ziuro-hire.onrender.com";
  }
  return envUrl || "http://localhost:8000";
};

const BASE_URL = getApiUrl();

/** Sanitize user input text — strip HTML tags and limit length. */
export function sanitizeInput(text: string, maxLength = 32000): string {
  return text
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, maxLength);
}

/** API error with status code and detail message. */
export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

/**
 * Make a fetch request to the backend.
 * Automatically attaches the auth token if provided, handles JSON, and throws ApiError on failure.
 */
async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  const { method = "GET", body, token, timeoutMs = 30000 } = options;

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
        // ignore JSON parse failure on error response
      }
      throw new ApiError(response.status, detail);
    }

    // Some endpoints return empty body (204 or empty JSON)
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

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface AuthResponseData {
  token: string;
  user: { id: string; name: string; email: string };
}

export function apiLogin(email: string, password: string) {
  return request<AuthResponseData>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export function apiSignup(name: string, email: string, password: string) {
  return request<AuthResponseData>("/auth/signup", {
    method: "POST",
    body: { name, email, password },
  });
}

export function apiLogout(token: string) {
  return request<void>("/auth/logout", {
    method: "POST",
    token,
  });
}

export function apiGetMe(token: string) {
  return request<{ id: string; name: string; email: string }>("/auth/me", {
    token,
  });
}

export function apiUpdateProfile(token: string, name: string, email: string) {
  return request<{ id: string; name: string; email: string }>("/auth/profile", {
    method: "PUT",
    token,
    body: { name, email },
  });
}

// ─── Chat ────────────────────────────────────────────────────────────────────

export interface ChatResponseData {
  response: string;
  session_id: string;
}

export function apiSendChat(
  message: string,
  sessionId?: string | null,
  mode: "general" | "realtime" = "general",
) {
  const endpoint = mode === "realtime" ? "/chat/realtime" : "/chat";
  return request<ChatResponseData>(endpoint, {
    method: "POST",
    body: {
      message: sanitizeInput(message),
      session_id: sessionId || undefined,
    },
    timeoutMs: mode === "realtime" ? 60000 : 30000,
  });
}

export interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export function apiGetChatHistory(sessionId: string) {
  return request<{ session_id: string; messages: ChatHistoryMessage[] }>(
    `/chat/history/${sessionId}`,
  );
}

export function apiClearChatHistory(sessionId: string) {
  return request<void>(`/chat/history/${sessionId}`, {
    method: "DELETE",
  });
}

// ─── Preferences ─────────────────────────────────────────────────────────────

export interface PreferencesData {
  voice: string;
  theme: string;
  fontSize: number;
  bubbleStyle: string;
}

export function apiGetPreferences(token: string) {
  return request<PreferencesData>("/preferences", { token });
}

export function apiUpdatePreferences(
  token: string,
  updates: Partial<PreferencesData>,
) {
  return request<PreferencesData>("/preferences", {
    method: "PUT",
    token,
    body: updates,
  });
}

// ─── Health ──────────────────────────────────────────────────────────────────

export function apiHealthCheck() {
  return request<{ status: string }>("/health");
}
