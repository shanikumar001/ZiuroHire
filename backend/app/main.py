"""
ZiuroHire AI — Main Application Entry Point (MongoDB Edition)
---------------------------------------------------------
FastAPI application with MongoDB Atlas for persistent storage.

All user, session, preference, and hiring data is stored in MongoDB Atlas.
Chat sessions are saved to both MongoDB and disk (for FAISS vector store rebuild).

ENDPOINTS:
- /             - API info
- /health       - System health check (includes MongoDB status)
- /chat         - General chat (pure LLM)
- /chat/realtime - Realtime chat (Tavily search + LLM)
- /chat/history  - Chat history
- /auth/*       - Authentication (signup/login/logout/me/profile)
- /preferences  - User preferences
- /resume/*     - Resume upload/analyze/ATS
- /job/*        - Job description analysis
- /candidate/*  - Ranking/comparison
- /interview/*  - Interview questions
- /search       - Candidate search
- /analytics    - Dashboard analytics
"""

import os
import fastapi
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import traceback
import logging

from app.models import (
    ChatRequest, ChatResponse,
    LoginRequest, SignupRequest, AuthResponse, UserResponse,
    ProfileUpdateRequest,
    PreferencesResponse, PreferencesUpdateRequest,
)

# Simple error message when Groq rate limit (daily token quota) is exceeded.
RATE_LIMIT_MESSAGE = (
    "You've hit the daily API limit for this assistant. "
    "Your credits will reset in a few hours, or you can upgrade your plan for more. "
    "Please try again later."
)

def is_rate_limit_error(exc: Exception) -> bool:
    """Check if the exception is a Groq rate limit (429 / tokens per day)."""
    msg = str(exc).lower()
    return "429" in msg or "rate limit" in msg or "tokens per day" in msg

from app.services.vector_store import VectorStoreService
from app.services.groq_service import GroqService
from app.services.realtime_service import RealtimeGroqService
from app.services.chat_service import ChatService
from app.services.user_service import UserService
from app.services.hiring_store import HiringStore
from app.services.mongodb import init_mongodb, close_mongodb, check_health as mongodb_health
from app.agents.resume_agent import ResumeAgent
from app.agents.jd_agent import JDAgent
from app.agents.ats_agent import ATSAgent
from app.agents.summary_agent import SummaryAgent
from app.agents.interview_agent import InterviewAgent
from app.agents.comparison_agent import ComparisonAgent
from app.agents.skill_gap_agent import SkillGapAgent
from app.agents.ranking_agent import RankingAgent
from app.agents.recruiter_agent import RecruiterAgent
from app.agents.hiring_recommendation_agent import HiringRecommendationAgent
from app.api import hiring_router as hiring_router_mod
from config import VECTOR_STORE_DIR

# ---------------------------------------------------------
# LOGGING
# ---------------------------------------------------------

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(name)-20s: %(message)s',
    datefmt='%Y-%m-%d %H:%M:%S'
)
logger = logging.getLogger("J.A.R.V.I.S")

# ---------------------------------------------------------
# GLOBAL SERVICE REFERENCES
# ---------------------------------------------------------
# Set during startup (lifespan) and used by all route handlers.
vector_store_service: VectorStoreService = None
groq_service: GroqService = None
realtime_service: RealtimeGroqService = None
chat_service: ChatService = None
user_service: UserService = None
hiring_store_service: HiringStore = None

def print_title():
    """Print the J.A.R.V.I.S ASCII art title."""
    title = """
   ╔══════════════════════════════════════════════════════════╗
   ║                                                          ║
   ║         ██╗ █████╗ ██████╗ ██╗   ██╗██╗███████╗          ║
   ║         ██║██╔══██╗██╔══██╗██║   ██║██║██╔════╝          ║
   ║         ██║███████║██████╔╝██║   ██║██║███████╗          ║
   ║    ██   ██║██╔══██║██╔══██╗╚██╗ ██╔╝██║╚════██║          ║
   ║    ╚█████╔╝██║  ██║██║  ██║ ╚████╔╝ ██║███████║          ║
   ║     ╚════╝ ╚═╝  ╚═╝╚═╝  ╚═╝  ╚═══╝  ╚═╝╚══════╝          ║
   ║                                                          ║
   ║          Just A Rather Very Intelligent System           ║
   ║                                                          ║
   ╚══════════════════════════════════════════════════════════╝
    """

    print(title)

# ---------------------------------------------------------
# LIFESPAN (STARTUP / SHUTDOWN)
# ---------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan manager - handles startup and shutdown.
    Now includes MongoDB initialization and shutdown.
    """
    global vector_store_service, groq_service, realtime_service, chat_service, user_service, hiring_store_service

    print_title()
    logger.info("=" * 60)
    logger.info("J.A.R.V.I.S. is starting up...")
    logger.info("=" * 60)

    try:
        # ----- MongoDB -----
        logger.info("Connecting to MongoDB Atlas...")
        db = await init_mongodb()
        logger.info("MongoDB Atlas connected successfully!")

        # Initialize vector store service
        logger.info("Initializing vector store service...")
        vector_store_service = VectorStoreService()
        vector_store_service.create_vector_store()
        logger.info("Vector store initialized successfully")

        # Initialize Groq service (general chat)
        logger.info("Initializing Groq service (general queries)...")
        groq_service = GroqService(vector_store_service)
        logger.info("Groq service initialized successfully")

        # Initialize Realtime Groq service (web search)
        logger.info("Initializing Realtime Groq service (with Tavily search)...")
        realtime_service = RealtimeGroqService(vector_store_service)
        logger.info("Realtime Groq service initialized successfully")

        # Initialize chat service (with MongoDB)
        logger.info("Initializing chat service...")
        chat_service = ChatService(groq_service, realtime_service, db=db)
        logger.info("Chat service initialized successfully")

        # Initialize user service (MongoDB)
        logger.info("Initializing user service (MongoDB)...")
        user_service = UserService(db)
        logger.info("User service initialized successfully")

        # Initialize hiring intelligence services (MongoDB)
        logger.info("Initializing Hiring Intelligence services (MongoDB)...")
        hiring_store_service = HiringStore(db)

        # Initialize all hiring AI agents
        _resume_agent = ResumeAgent(groq_service)
        _jd_agent = JDAgent(groq_service)
        _ats_agent = ATSAgent(groq_service)
        _summary_agent = SummaryAgent(groq_service)
        _interview_agent = InterviewAgent(groq_service)
        _comparison_agent = ComparisonAgent(groq_service)
        _skill_gap_agent = SkillGapAgent(groq_service)
        _ranking_agent = RankingAgent(groq_service)
        _recruiter_agent = RecruiterAgent(groq_service)
        _hiring_rec_agent = HiringRecommendationAgent(groq_service)

        # Wire agents into the hiring router module (module-level globals)
        hiring_router_mod.hiring_store = hiring_store_service
        hiring_router_mod.user_service = user_service
        hiring_router_mod.resume_agent = _resume_agent
        hiring_router_mod.jd_agent = _jd_agent
        hiring_router_mod.ats_agent = _ats_agent
        hiring_router_mod.summary_agent = _summary_agent
        hiring_router_mod.interview_agent = _interview_agent
        hiring_router_mod.comparison_agent = _comparison_agent
        hiring_router_mod.skill_gap_agent = _skill_gap_agent
        hiring_router_mod.ranking_agent = _ranking_agent
        hiring_router_mod.recruiter_agent = _recruiter_agent
        hiring_router_mod.hiring_rec_agent = _hiring_rec_agent
        logger.info("Hiring Intelligence services initialized (10 AI agents)")

        # Ensure default candidates pool is seeded in database in background (disabled)
        # import asyncio
        # asyncio.create_task(hiring_router_mod.ensure_default_candidates_seeded())

        # Startup complete
        logger.info("-" * 60)
        logger.info("Service Status:")
        logger.info("  MongoDB Atlas: Connected ✓")
        logger.info("  Vector Store: Ready")
        logger.info("  Groq AI (General): Ready")
        logger.info("  Realtime Service: Ready")
        logger.info("  User Service: Ready (MongoDB)")
        logger.info("  Hiring Intelligence: Ready (10 agents, MongoDB)")
        logger.info("-" * 60)
        logger.info("ZiuroHire AI Hiring Intelligence Platform is online!")
        logger.info(f"API: http://localhost:8000/")
        logger.info(f"Docs: http://localhost:8000/docs")
        logger.info("-" * 60)

        yield

        # Shutdown: Save active sessions and close MongoDB
        logger.info("Shutting down J.A.R.V.I.S...")
        if chat_service:
            for session_id in list(chat_service.sessions.keys()):
                await chat_service.save_chat_session(session_id)

        # Close MongoDB connection
        await close_mongodb()
        logger.info("All sessions saved. MongoDB closed. Goodbye!")

    except Exception as e:
        logger.error(f"Fatal error during startup: {e}", exc_info=True)
        raise

# ---------------------------------------------------------
# FASTAPI APP AND CORS
# ---------------------------------------------------------
# lifespan runs at startup (build services) and once at shutdown (save sessions).
app = FastAPI(
    title="ZiuroHire AI — Hiring Intelligence Platform",
    description="AI-powered Hiring Intelligence Platform with resume analysis, candidate ranking, ATS checking, and more.",
    lifespan=lifespan
)

# Allow local development origins + Render static sites/deployments dynamically.
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
env_origins = os.environ.get("ALLOWED_ORIGINS")
if env_origins:
    allowed_origins.extend([o.strip() for o in env_origins.split(",") if o.strip()])

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.onrender\.com",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include hiring intelligence router (all new endpoints are additive)
app.include_router(hiring_router_mod.router)

# ---------------------------------------------------------
# ENDPOINTS
# ---------------------------------------------------------

@app.get("/")
async def root():
    """Return the API name and a short description of each endpoint (for discovery)."""
    return {
        "name": "ZiuroHire AI — Hiring Intelligence Platform",
        "storage": "MongoDB Atlas",
        "endpoints": {
            "/chat": "General chat (pure LLM, no web search)",
            "/chat/realtime": "Realtime chat (with Tavily search)",
            "/chat/history/{id}": "Get chat history",
            "/health": "System health check",
            "/auth/login": "User login",
            "/auth/signup": "User signup",
            "/resume/upload": "Upload a resume",
            "/analytics": "Dashboard analytics",
        }
    }

@app.get("/health")
async def health():
    """Verify 'healthy' and whether each service is initialized. Includes MongoDB health."""
    mongo_status = await mongodb_health()
    return {
        "status": "healthy",
        "mongodb": mongo_status,
        "vector_store": vector_store_service is not None,
        "groq_service": groq_service is not None,
        "realtime_service": realtime_service is not None,
        "chat_service": chat_service is not None,
        "user_service": user_service is not None,
        "hiring_store": hiring_store_service is not None,
    }

@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    General chat endpoint - send a message to J.A.R.V.I.S.
    Uses the general chatbot mode which does NOT perform web searches.
    """
    if not chat_service:
        raise HTTPException(status_code=503, detail="Chat service not initialized")

    try:
        session_id = await chat_service.get_or_create_session(request.session_id)
        response_text = chat_service.process_message(session_id, request.message)
        await chat_service.save_chat_session(session_id)
        return ChatResponse(response=response_text, session_id=session_id)
    except ValueError as e:
        logger.warning(f"Invalid session id: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        if is_rate_limit_error(e):
            logger.warning("Rate limit hit: {e}")
            raise HTTPException(status_code=429, detail=RATE_LIMIT_MESSAGE)
        logger.error(f"Error processing chat: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error processing chat: {str(e)}")

@app.post("/chat/realtime", response_model=ChatResponse)
async def chat_realtime(request: ChatRequest):
    """
    Realtime chat endpoint - send a message to J.A.R.V.I.S with Tavily web search.
    """
    if not chat_service:
        raise HTTPException(status_code=503, detail="Chat service not initialized")
    
    if not realtime_service:
        raise HTTPException(status_code=503, detail="Realtime service not initialized")

    try:
        session_id = await chat_service.get_or_create_session(request.session_id)
        response_text = chat_service.process_realtime_message(session_id, request.message)
        await chat_service.save_chat_session(session_id)
        return ChatResponse(response=response_text, session_id=session_id)
    except ValueError as e:
        logger.warning(f"Invalid session id: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        if is_rate_limit_error(e):
            logger.warning("Rate limit hit: {e}")
            raise HTTPException(status_code=429, detail=RATE_LIMIT_MESSAGE)
        logger.error(f"Error processing realtime chat: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error processing chat: {str(e)}")

@app.get("/chat/history/{session_id}")
async def get_chat_history(session_id: str):
    """Get chat history for a specific session."""
    if not chat_service:
        raise HTTPException(status_code=503, detail="Chat service not initialized")

    try:
        messages = chat_service.get_chat_history(session_id)
        return {
            "session_id": session_id,
            "messages": [{"role": msg.role, "content": msg.content} for msg in messages]
        }
    except Exception as e:
        logger.error(f"Error retrieving history: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error retrieving history: {str(e)}")


# ---------------------------------------------------------
# AUTH HELPER
# ---------------------------------------------------------

def _get_token(authorization: str = None) -> str:
    """Extract Bearer token from Authorization header."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")
    return authorization[7:]


# ---------------------------------------------------------
# AUTH ENDPOINTS (now async — MongoDB)
# ---------------------------------------------------------

@app.post("/auth/login", response_model=AuthResponse)
async def login(request: LoginRequest):
    """Authenticate user with email and password. Returns token + user info."""
    if not user_service:
        raise HTTPException(status_code=503, detail="User service not initialized")
    try:
        result = await user_service.login(request.email, request.password)
        return AuthResponse(
            token=result["token"],
            user=UserResponse(**result["user"]),
        )
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except Exception as e:
        logger.error(f"Login error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Login failed")


@app.post("/auth/signup", response_model=AuthResponse)
async def signup(request: SignupRequest):
    """Create a new user account. Returns token + user info."""
    if not user_service:
        raise HTTPException(status_code=503, detail="User service not initialized")
    try:
        result = await user_service.signup(request.name, request.email, request.password)
        return AuthResponse(
            token=result["token"],
            user=UserResponse(**result["user"]),
        )
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))
    except Exception as e:
        logger.error(f"Signup error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Signup failed")


@app.post("/auth/logout")
async def logout(authorization: str = fastapi.Header(None)):
    """Invalidate the session token."""
    if not user_service:
        raise HTTPException(status_code=503, detail="User service not initialized")
    try:
        token = _get_token(authorization)
        await user_service.logout(token)
        return {"message": "Logged out successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Logout error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Logout failed")


@app.get("/auth/me", response_model=UserResponse)
async def get_me(authorization: str = fastapi.Header(None)):
    """Get the current user's info from their session token."""
    if not user_service:
        raise HTTPException(status_code=503, detail="User service not initialized")
    try:
        token = _get_token(authorization)
        user = await user_service.get_user_by_token(token)
        if not user:
            raise HTTPException(status_code=401, detail="Invalid or expired session")
        return UserResponse(**user)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get user error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to get user info")


@app.put("/auth/profile", response_model=UserResponse)
async def update_profile(request: ProfileUpdateRequest, authorization: str = fastapi.Header(None)):
    """Update the current user's name and email."""
    if not user_service:
        raise HTTPException(status_code=503, detail="User service not initialized")
    try:
        token = _get_token(authorization)
        result = await user_service.update_profile(token, request.name, request.email)
        return UserResponse(**result)
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Update profile error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to update profile")


# ---------------------------------------------------------
# PREFERENCES ENDPOINTS (now async — MongoDB)
# ---------------------------------------------------------

@app.get("/preferences", response_model=PreferencesResponse)
async def get_preferences(authorization: str = fastapi.Header(None)):
    """Get the current user's preferences."""
    if not user_service:
        raise HTTPException(status_code=503, detail="User service not initialized")
    try:
        token = _get_token(authorization)
        prefs = await user_service.get_preferences(token)
        return PreferencesResponse(**prefs)
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except Exception as e:
        logger.error(f"Get preferences error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to get preferences")


@app.put("/preferences", response_model=PreferencesResponse)
async def update_preferences(request: PreferencesUpdateRequest, authorization: str = fastapi.Header(None)):
    """Update the current user's preferences (partial update)."""
    if not user_service:
        raise HTTPException(status_code=503, detail="User service not initialized")
    try:
        token = _get_token(authorization)
        updates = request.model_dump(exclude_none=True)
        prefs = await user_service.update_preferences(token, updates)
        return PreferencesResponse(**prefs)
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except Exception as e:
        logger.error(f"Update preferences error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to update preferences")


# ---------------------------------------------------------
# CLEAR CHAT HISTORY ENDPOINT
# ---------------------------------------------------------

@app.delete("/chat/history/{session_id}")
async def delete_chat_history(session_id: str):
    """Clear chat history for a specific session."""
    if not chat_service:
        raise HTTPException(status_code=503, detail="Chat service not initialized")
    try:
        # Remove from in-memory sessions
        if session_id in chat_service.sessions:
            del chat_service.sessions[session_id]

        # Delete file from disk
        from config import CHATS_DATA_DIR
        safe_session_id = session_id.replace("-", "").replace(" ", "_")
        filepath = CHATS_DATA_DIR / f"chat_{safe_session_id}.json"
        if filepath.exists():
            filepath.unlink()

        # Delete from MongoDB
        if chat_service.chats_collection:
            await chat_service.chats_collection.delete_one({"session_id": session_id})

        return {"message": "Chat history cleared"}
    except Exception as e:
        logger.error(f"Error clearing chat history: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to clear history: {str(e)}")


# #########################################################
# STANDALONE RUN (python app_main.py)
# #########################################################

def run():
    """Start the uvicorn server."""
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )

if __name__ == "__main__":
    run()
