"""
DATA MODELS MODULE
==================

This file defines the Pydantic models used for API requests, responses, and
internal chat storage. FastAPI uses these to validate incoming JSON and to
serialize responses; the chat service uses them when saving/loading sessions.

MODELS:
ChatRequest - Body of POST /chat and POST /chat/realtime (message + optional session_id).
ChatResponse - Body returned by both chat endpoints (response text + session_id).
ChatMessage - One message in a conversation (role + content). Used inside ChatHistory.
ChatHistory - Full conversation: session_id + list of ChatMessage. Used when saving to disk.
"""

from pydantic import BaseModel, Field
from typing import List, Optional


# ==============================================================================
# MESSAGE AND REQUEST/RESPONSE MODELS
# ==============================================================================

class ChatMessage(BaseModel):
    """
    A single message in a conversation (user or assistant).

    Stored in order inside a session. No timestamp; order defines chronology.
    """
    role: str       # Either "user" (human) or "assistant" (Jarvis).
    content: str    # The message text.


class ChatRequest(BaseModel):
    """
    Request body for POST /chat and POST /chat/realtime.

    - message: Required. The user's question or message. Must be 1-32,000 characters
      (validated by Pydantic; empty or too long returns 422).
    - session_id: Optional. If omitted, the server creates a new session and returns
      its ID. If provided, the server uses it (and loads from disk if that session exists).
    """
    # ... means required; min/max length prevent empty input and token overflow.
    message: str = Field(..., min_length=1, max_length=32_000)
    session_id: Optional[str] = None


class ChatResponse(BaseModel):
    """
    Response body for POST /chat and POST /chat/realtime.

    - response: The assistant's reply text.
    - session_id: The session this message belongs to; send it on the next request to continue.
    """
    response: str
    session_id: str


class ChatHistory(BaseModel):
    """
    Internal model for a full conversation: session id plus ordered list of messages.

    Used when saving a session to disk (chat_service serializes this to JSON).
    """
    session_id: str
    messages: List[ChatMessage]


# ==============================================================================
# AUTH MODELS
# ==============================================================================

class LoginRequest(BaseModel):
    """Request body for POST /auth/login."""
    email: str = Field(..., min_length=1, max_length=255)
    password: str = Field(..., min_length=1, max_length=255)


class SignupRequest(BaseModel):
    """Request body for POST /auth/signup."""
    name: str = Field(..., min_length=1, max_length=255)
    email: str = Field(..., min_length=1, max_length=255)
    password: str = Field(..., min_length=8, max_length=255)


class UserResponse(BaseModel):
    """User info returned in responses."""
    id: str
    name: str
    email: str


class AuthResponse(BaseModel):
    """Response body for login/signup — token + user info."""
    token: str
    user: UserResponse


class ProfileUpdateRequest(BaseModel):
    """Request body for PUT /auth/profile."""
    name: str = Field(..., min_length=1, max_length=255)
    email: str = Field(..., min_length=1, max_length=255)


# ==============================================================================
# PREFERENCES MODELS
# ==============================================================================

class PreferencesResponse(BaseModel):
    """User preferences returned in responses."""
    voice: str = "default"
    theme: str = "dark"
    fontSize: int = 16
    bubbleStyle: str = "rounded"
    voiceEnabled: bool = True


class PreferencesUpdateRequest(BaseModel):
    """Request body for PUT /preferences."""
    voice: Optional[str] = None
    theme: Optional[str] = None
    fontSize: Optional[int] = None
    bubbleStyle: Optional[str] = None
    voiceEnabled: Optional[bool] = None


# ==============================================================================
# HIRING INTELLIGENCE MODELS (re-exported from submodule)
# ==============================================================================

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