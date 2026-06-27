"""
USER SERVICE MODULE (MongoDB)
==============================

Handles authentication, user profiles, and preferences using MongoDB Atlas.
All operations are async and use the Motor driver for MongoDB.

COLLECTIONS:
- users       — user accounts (user_id, name, email, password_hash)
- sessions    — session tokens mapped to user IDs
- preferences — user preferences (voice, theme, fontSize, bubbleStyle, voiceEnabled)
"""

import logging
import uuid
import datetime
from typing import Optional, Dict, Any

import bcrypt
from motor.motor_asyncio import AsyncIOMotorDatabase

logger = logging.getLogger("ZiuroHire.UserService")

# Default preferences for new users
DEFAULT_PREFERENCES = {
    "voice": "default",
    "theme": "dark",
    "fontSize": 16,
    "bubbleStyle": "rounded",
    "voiceEnabled": True,
}


class UserService:
    """
    Manages user accounts, sessions, and preferences using MongoDB.
    All methods are async for use with FastAPI.
    """

    def __init__(self, db: AsyncIOMotorDatabase):
        """Initialize with a Motor database reference."""
        self.db = db
        self.users = db["users"]
        self.sessions = db["sessions"]
        self.preferences = db["preferences"]
        logger.info("UserService initialized (MongoDB storage)")

    # ---------------------------------------------------------
    # AUTH: SIGNUP / LOGIN / LOGOUT
    # ---------------------------------------------------------

    async def signup(self, name: str, email: str, password: str) -> Dict[str, Any]:
        """
        Create a new user account.
        Returns {"token": str, "user": {"id", "name", "email"}} on success.
        Raises ValueError if email already exists.
        """
        email_lower = email.strip().lower()

        # Check for duplicate email (case-insensitive)
        existing = await self.users.find_one({"email": email_lower})
        if existing:
            raise ValueError("An account with this email already exists.")

        # Create user
        user_id = str(uuid.uuid4())
        password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

        user_doc = {
            "user_id": user_id,
            "name": name.strip(),
            "email": email_lower,
            "password_hash": password_hash,
            "created_at": datetime.datetime.utcnow().isoformat(),
        }
        await self.users.insert_one(user_doc)

        # Create session
        token = str(uuid.uuid4())
        session_doc = {
            "token": token,
            "user_id": user_id,
            "created_at": datetime.datetime.utcnow().isoformat(),
        }
        await self.sessions.insert_one(session_doc)

        # Create default preferences
        prefs_doc = {
            "user_id": user_id,
            **dict(DEFAULT_PREFERENCES),
        }
        await self.preferences.insert_one(prefs_doc)

        logger.info("User signed up: %s (%s)", user_id, email_lower)
        return {
            "token": token,
            "user": {"id": user_id, "name": name.strip(), "email": email_lower},
        }

    async def login(self, email: str, password: str) -> Dict[str, Any]:
        """
        Authenticate user with email and password.
        Returns {"token": str, "user": {"id", "name", "email"}} on success.
        Raises ValueError if credentials are invalid.
        """
        email_lower = email.strip().lower()
        user_doc = await self.users.find_one({"email": email_lower})

        if not user_doc:
            raise ValueError("Invalid email or password.")

        # Verify password
        stored_hash = user_doc.get("password_hash", "")
        if not bcrypt.checkpw(password.encode("utf-8"), stored_hash.encode("utf-8")):
            raise ValueError("Invalid email or password.")

        # Create session
        token = str(uuid.uuid4())
        session_doc = {
            "token": token,
            "user_id": user_doc["user_id"],
            "created_at": datetime.datetime.utcnow().isoformat(),
        }
        await self.sessions.insert_one(session_doc)

        logger.info("User logged in: %s", user_doc["user_id"])
        return {
            "token": token,
            "user": {
                "id": user_doc["user_id"],
                "name": user_doc["name"],
                "email": user_doc["email"],
            },
        }

    async def logout(self, token: str):
        """Remove session token from MongoDB."""
        await self.sessions.delete_one({"token": token})

    # ---------------------------------------------------------
    # SESSION / USER LOOKUP
    # ---------------------------------------------------------

    async def get_user_by_token(self, token: str) -> Optional[Dict[str, str]]:
        """
        Look up user by session token.
        Returns {"id", "name", "email"} or None if token is invalid.
        """
        session_doc = await self.sessions.find_one({"token": token})
        if not session_doc:
            return None

        user_doc = await self.users.find_one({"user_id": session_doc["user_id"]})
        if not user_doc:
            return None

        return {
            "id": user_doc["user_id"],
            "name": user_doc["name"],
            "email": user_doc["email"],
        }

    # ---------------------------------------------------------
    # PROFILE
    # ---------------------------------------------------------

    async def update_profile(self, token: str, name: str, email: str) -> Dict[str, str]:
        """
        Update user's name and email.
        Returns updated {"id", "name", "email"}.
        Raises ValueError if token is invalid or email is taken by another user.
        """
        session_doc = await self.sessions.find_one({"token": token})
        if not session_doc:
            raise ValueError("Invalid session token.")

        user_id = session_doc["user_id"]
        email_lower = email.strip().lower()

        # Check email uniqueness (exclude current user)
        existing = await self.users.find_one({
            "email": email_lower,
            "user_id": {"$ne": user_id}
        })
        if existing:
            raise ValueError("This email is already in use by another account.")

        # Update user
        result = await self.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name.strip(), "email": email_lower}},
        )

        if result.matched_count == 0:
            raise ValueError("User not found.")

        return {"id": user_id, "name": name.strip(), "email": email_lower}

    # ---------------------------------------------------------
    # PREFERENCES
    # ---------------------------------------------------------

    async def get_preferences(self, token: str) -> Dict[str, Any]:
        """
        Get user preferences. Returns default preferences if none exist.
        Raises ValueError if token is invalid.
        """
        session_doc = await self.sessions.find_one({"token": token})
        if not session_doc:
            raise ValueError("Invalid session token.")

        user_id = session_doc["user_id"]
        prefs_doc = await self.preferences.find_one({"user_id": user_id})

        if not prefs_doc:
            # Create default preferences if they don't exist
            default = {"user_id": user_id, **dict(DEFAULT_PREFERENCES)}
            await self.preferences.insert_one(default)
            return dict(DEFAULT_PREFERENCES)

        # Return only preference fields (exclude _id, user_id)
        return {
            k: v for k, v in prefs_doc.items()
            if k not in ("_id", "user_id")
        }

    async def update_preferences(self, token: str, updates: Dict[str, Any]) -> Dict[str, Any]:
        """
        Update user preferences (partial update — only provided fields).
        Returns the full updated preferences dict.
        Raises ValueError if token is invalid.
        """
        session_doc = await self.sessions.find_one({"token": token})
        if not session_doc:
            raise ValueError("Invalid session token.")

        user_id = session_doc["user_id"]

        # Only update allowed fields
        allowed_keys = {"voice", "theme", "fontSize", "bubbleStyle", "voiceEnabled"}
        set_fields = {}
        for key, value in updates.items():
            if key in allowed_keys and value is not None:
                set_fields[key] = value

        if set_fields:
            await self.preferences.update_one(
                {"user_id": user_id},
                {"$set": set_fields},
                upsert=True,
            )

        # Return updated preferences
        prefs_doc = await self.preferences.find_one({"user_id": user_id})
        if prefs_doc:
            return {k: v for k, v in prefs_doc.items() if k not in ("_id", "user_id")}
        return dict(DEFAULT_PREFERENCES)
