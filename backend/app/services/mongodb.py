"""
MONGODB CONNECTION MODULE
=========================

Provides a singleton MongoDB connection manager using Motor (async MongoDB driver).
All services import `get_database()` to access the shared database instance.

USAGE:
    from app.services.mongodb import get_database, init_mongodb, close_mongodb

    # At startup (in lifespan):
    await init_mongodb()

    # In any service:
    db = get_database()
    users = db["users"]
    result = await users.find_one({"email": "test@example.com"})

    # At shutdown:
    await close_mongodb()

COLLECTIONS:
    - users        — user accounts (user_id, name, email, password_hash)
    - sessions     — session tokens (token → user_id)
    - preferences  — user preferences (user_id → settings)
    - resumes      — parsed resume data
    - jobs         — parsed job descriptions
    - activities   — activity log entries
    - ats_scores   — ATS scores per resume
    - chats        — chat session history
"""

import logging
from typing import Optional

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from config import MONGODB_URI, MONGODB_DB_NAME

logger = logging.getLogger("ZiuroHire.MongoDB")

# ---------------------------------------------------------------------------
# SINGLETON STATE
# ---------------------------------------------------------------------------

_client: Optional[AsyncIOMotorClient] = None
_database: Optional[AsyncIOMotorDatabase] = None


# ---------------------------------------------------------------------------
# PUBLIC API
# ---------------------------------------------------------------------------

async def init_mongodb() -> AsyncIOMotorDatabase:
    """
    Initialize the MongoDB connection and return the database instance.
    Creates indexes for optimal query performance.
    Call this once at application startup (in lifespan).
    """
    global _client, _database

    if not MONGODB_URI:
        raise ValueError(
            "MONGODB_URI is not set. Add it to your .env file. "
            "Example: MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/db"
        )

    logger.info("Connecting to MongoDB Atlas...")
    
    # Pre-configure dns resolver fallbacks to avoid local macOS SRV resolution timeouts
    try:
        import dns.resolver
        dns.resolver.default_resolver = dns.resolver.Resolver(configure=False)
        dns.resolver.default_resolver.nameservers = ['8.8.8.8', '1.1.1.1']
    except Exception as e:
        logger.warning("Could not pre-configure dns resolver: %s", e)

    _client = AsyncIOMotorClient(MONGODB_URI)
    _database = _client[MONGODB_DB_NAME]

    # Verify connection by pinging the server
    try:
        await _client.admin.command("ping")
        logger.info("MongoDB Atlas connection successful!")
    except Exception as e:
        logger.error("Failed to connect to MongoDB Atlas: %s", e)
        raise

    # Create indexes for optimal performance
    await _create_indexes()

    return _database


async def _create_indexes():
    """Create MongoDB indexes for fast queries."""
    db = _database
    if db is None:
        return

    try:
        # Users collection: unique email index
        await db["users"].create_index("user_id", unique=True)
        await db["users"].create_index("email", unique=True)

        # Sessions collection: token index for fast lookup
        await db["sessions"].create_index("token", unique=True)
        await db["sessions"].create_index("user_id")

        # Preferences collection: user_id index
        await db["preferences"].create_index("user_id", unique=True)

        # Resumes collection: resume_id index
        await db["resumes"].create_index("resume_id", unique=True)
        await db["resumes"].create_index("name")

        # Jobs collection: job_id index
        await db["jobs"].create_index("job_id", unique=True)

        # Activities collection: timestamp index for sorted queries
        await db["activities"].create_index("timestamp", unique=False)
        await db["activities"].create_index("type")

        # ATS scores collection: resume_id index
        await db["ats_scores"].create_index("resume_id", unique=True)

        # Chats collection: session_id index
        await db["chats"].create_index("session_id", unique=True)

        logger.info("MongoDB indexes created successfully")
    except Exception as e:
        logger.warning("Error creating indexes (may already exist): %s", e)


def get_database() -> AsyncIOMotorDatabase:
    """
    Get the shared MongoDB database instance.
    Raises RuntimeError if init_mongodb() hasn't been called yet.
    """
    if _database is None:
        raise RuntimeError(
            "MongoDB is not initialized. Call init_mongodb() first (usually in lifespan)."
        )
    return _database


async def close_mongodb():
    """
    Close the MongoDB connection gracefully.
    Call this at application shutdown (in lifespan).
    """
    global _client, _database
    if _client is not None:
        _client.close()
        _client = None
        _database = None
        logger.info("MongoDB connection closed")


async def check_health() -> dict:
    """
    Check MongoDB connection health.
    Returns a dict with status info for the /health endpoint.
    """
    if _client is None or _database is None:
        return {"connected": False, "error": "Not initialized"}

    try:
        result = await _client.admin.command("ping")
        return {"connected": True, "database": MONGODB_DB_NAME, "ping": result.get("ok", 0)}
    except Exception as e:
        return {"connected": False, "error": str(e)}
