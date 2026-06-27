"""
CHAT SERVICE MODULE (MongoDB + Disk)
======================================

This service owns all chat session and conversation logic. It is used by the
/chat and /chat/realtime endpoints.

Chat sessions are stored in BOTH MongoDB (for persistence/retrieval) and
disk files (for FAISS vector store rebuild on startup).

RESPONSIBILITIES:
- get_or_create_session(session_id): Return existing session or create new one.
- add_message / get_chat_history: Keep messages in memory per session.
- format_history_for_llm: Turn the message list into (user, assistant) pairs.
- process_message / process_realtime_message: Handle chat flow.
- save_chat_session: Write session to both MongoDB and disk.
"""

import json
import logging
from pathlib import Path
from typing import List, Optional, Dict
import uuid

from config import CHATS_DATA_DIR, MAX_CHAT_HISTORY_TURNS
from app.models import ChatMessage, ChatHistory
from app.services.groq_service import GroqService
from app.services.realtime_service import RealtimeGroqService
from motor.motor_asyncio import AsyncIOMotorDatabase

logger = logging.getLogger("ZiuroHire.ChatService")


class ChatService:
    """
    Manages chat sessions: in-memory message lists, load/save to disk + MongoDB,
    and calls Groq (or Realtime) to get replies.
    """

    def __init__(
        self,
        groq_service: GroqService,
        realtime_service: RealtimeGroqService = None,
        db: AsyncIOMotorDatabase = None,
    ):
        """Store references to the Groq, Realtime services, and MongoDB database."""
        self.groq_service = groq_service
        self.realtime_service = realtime_service
        self.db = db
        self.chats_collection = db["chats"] if db is not None else None
        # Map: session_id -> list of ChatMessage (in memory for active sessions).
        self.sessions: Dict[str, List[ChatMessage]] = {}

    # ---------------------------------------------------------
    # SESSION LOAD / VALIDATE / GET-OR-CREATE
    # ---------------------------------------------------------

    def load_session_from_disk(self, session_id: str) -> bool:
        """
        Load a session from database/chats_data/ if a file for this session_id exists.
        Returns True if loaded, False if file missing or unreadable.
        """
        safe_session_id = session_id.replace("-", "").replace(" ", "_")
        filename = f"chat_{safe_session_id}.json"
        filepath = CHATS_DATA_DIR / filename

        if not filepath.exists():
            return False

        try:
            with open(filepath, "r", encoding="utf-8") as f:
                chat_dict = json.load(f)
                messages = [
                    ChatMessage(role=msg.get("role"), content=msg.get("content"))
                    for msg in chat_dict.get("messages", [])
                ]
                self.sessions[session_id] = messages
                return True
        except Exception as e:
            logger.warning("Failed to load session %s from disk: %s", session_id, e)
            return False

    async def load_session_from_mongodb(self, session_id: str) -> bool:
        """
        Load a session from MongoDB if it exists.
        Returns True if loaded, False if not found.
        """
        if self.chats_collection is None:
            return False

        try:
            doc = await self.chats_collection.find_one({"session_id": session_id})
            if not doc:
                return False

            messages = [
                ChatMessage(role=msg.get("role"), content=msg.get("content"))
                for msg in doc.get("messages", [])
            ]
            self.sessions[session_id] = messages
            return True
        except Exception as e:
            logger.warning("Failed to load session %s from MongoDB: %s", session_id, e)
            return False

    def validate_session_id(self, session_id: str) -> bool:
        """Return True if session_id is safe to use."""
        if not session_id or not session_id.strip():
            return False
        if ".." in session_id or "/" in session_id or "\\" in session_id:
            return False
        if len(session_id) > 255:
            return False
        return True

    async def get_or_create_session(self, session_id: Optional[str] = None) -> str:
        """
        Return a session ID and ensure that session exists in memory.
        Tries: memory → disk → MongoDB → create new.
        """
        if not session_id:
            new_session_id = str(uuid.uuid4())
            self.sessions[new_session_id] = []
            return new_session_id

        if not self.validate_session_id(session_id):
            raise ValueError(
                f"Invalid session_id format: {session_id}. Session ID must be non-empty, "
                "not contain path traversal characters, and be under 255 characters."
            )

        if session_id in self.sessions:
            return session_id

        # Try loading from disk first (for FAISS compatibility)
        if self.load_session_from_disk(session_id):
            return session_id

        # Try loading from MongoDB
        if await self.load_session_from_mongodb(session_id):
            return session_id

        # New session
        self.sessions[session_id] = []
        return session_id

    # ---------------------------------------------------------
    # MESSAGES AND HISTORY FORMATTING
    # ---------------------------------------------------------

    def add_message(self, session_id: str, role: str, content: str):
        """Append one message to the session's message list."""
        if session_id not in self.sessions:
            self.sessions[session_id] = []
        self.sessions[session_id].append(ChatMessage(role=role, content=content))

    def get_chat_history(self, session_id: str) -> List[ChatMessage]:
        """Return the list of messages for this session."""
        return self.sessions.get(session_id, [])

    def format_history_for_llm(self, session_id: str, exclude_last: bool = False) -> List[tuple]:
        """Build a list of (user, assistant_text) pairs for the LLM prompt."""
        messages = self.get_chat_history(session_id)
        history = []

        messages_to_process = messages[:-1] if exclude_last and messages else messages

        i = 0
        while i < len(messages_to_process) - 1:
            user_msg = messages_to_process[i]
            ai_msg = messages_to_process[i + 1]
            if user_msg.role == "user" and ai_msg.role == "assistant":
                history.append((user_msg.content, ai_msg.content))
                i += 2
            else:
                i += 1

        if len(history) > MAX_CHAT_HISTORY_TURNS:
            history = history[-MAX_CHAT_HISTORY_TURNS:]

        return history

    # ---------------------------------------------------------
    # PROCESS MESSAGE (GENERAL AND REALTIME)
    # ---------------------------------------------------------

    def process_message(self, session_id: str, user_message: str) -> str:
        """Handle one general-chat message."""
        self.add_message(session_id, "user", user_message)
        chat_history = self.format_history_for_llm(session_id, exclude_last=True)

        response = self.groq_service.get_response(question=user_message, chat_history=chat_history)

        self.add_message(session_id, "assistant", response)
        return response

    def process_realtime_message(self, session_id: str, user_message: str) -> str:
        """Handle one realtime message (Tavily + Groq)."""
        if not self.realtime_service:
            raise ValueError("Realtime service is not initialized.")

        self.add_message(session_id, "user", user_message)
        chat_history = self.format_history_for_llm(session_id, exclude_last=True)
        response = self.realtime_service.get_response(query=user_message, chat_history=chat_history)
        self.add_message(session_id, "assistant", response)
        return response

    # ---------------------------------------------------------
    # PERSIST SESSION TO DISK + MONGODB
    # ---------------------------------------------------------

    async def save_chat_session(self, session_id: str):
        """
        Write this session's messages to both disk (for FAISS) and MongoDB.
        """
        if session_id not in self.sessions or not self.sessions[session_id]:
            return

        messages = self.sessions[session_id]
        messages_list = [{"role": msg.role, "content": msg.content} for msg in messages]

        # Save to disk (for FAISS vector store rebuild)
        self._save_to_disk(session_id, messages_list)

        # Save to MongoDB
        if self.chats_collection is not None:
            try:
                await self.chats_collection.update_one(
                    {"session_id": session_id},
                    {"$set": {
                        "session_id": session_id,
                        "messages": messages_list,
                        "updated_at": __import__("datetime").datetime.utcnow().isoformat(),
                    }},
                    upsert=True,
                )
            except Exception as e:
                logger.error("Failed to save chat session %s to MongoDB: %s", session_id, e)

    def _save_to_disk(self, session_id: str, messages_list: list):
        """Write session to disk file (for FAISS vector store)."""
        safe_session_id = session_id.replace("-", "").replace(" ", "_")
        filename = f"chat_{safe_session_id}.json"
        filepath = CHATS_DATA_DIR / filename
        chat_dict = {
            "session_id": session_id,
            "messages": messages_list,
        }

        try:
            with open(filepath, "w", encoding="utf-8") as f:
                json.dump(chat_dict, f, indent=2, ensure_ascii=False)
        except Exception as e:
            logger.error("Failed to save chat session %s to disk: %s", session_id, e)