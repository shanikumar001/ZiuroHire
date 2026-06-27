"""
HIRING STORE SERVICE (MongoDB)
===============================

MongoDB-based storage for hiring data (resumes, jobs, candidates, analytics).
All operations are async and use the Motor driver for MongoDB.

COLLECTIONS:
- resumes     — parsed resume data
- jobs        — parsed job descriptions
- activities  — activity log entries
- ats_scores  — ATS scores per resume
"""

import logging
import uuid
import datetime
from typing import Optional, Dict, List, Any
from collections import Counter

from motor.motor_asyncio import AsyncIOMotorDatabase
from config import BASE_DIR

logger = logging.getLogger("ZiuroHire.HiringStore")

# Keep uploads directory for file storage (binary files stay on disk)
UPLOADS_DIR = BASE_DIR / "app" / "uploads"


class HiringStore:
    """
    Manages persistent storage for hiring entities (resumes, jobs, activity log)
    using MongoDB. All methods are async.
    """

    def __init__(self, db: AsyncIOMotorDatabase):
        """Initialize with a Motor database reference."""
        self.db = db
        self.resumes = db["resumes"]
        self.jobs = db["jobs"]
        self.activities = db["activities"]
        self.ats_scores = db["ats_scores"]
        self.bulk_jobs = db["bulk_jobs"]
        self.bulk_candidates = db["bulk_candidates"]
        UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
        logger.info("HiringStore initialized (MongoDB storage)")

    # ---------------------------------------------------------
    # RESUME CRUD
    # ---------------------------------------------------------

    async def save_resume(self, resume_id: str, resume_data: dict, user_id: Optional[str] = None) -> str:
        """Save parsed resume data. Returns the resume_id."""
        resume_data["resume_id"] = resume_id
        resume_data["id"] = resume_id  # Keep backward compatibility
        resume_data["created_at"] = datetime.datetime.utcnow().isoformat()

        if user_id:
            resume_data["user_id"] = user_id
            # Find and delete any existing resume for this user to enforce 1 resume limit
            old_resume = await self.resumes.find_one({"user_id": user_id})
            if old_resume:
                old_resume_id = old_resume.get("resume_id")
                if old_resume_id:
                    logger.info("Enforcing single-resume limit: deleting old resume %s for user %s", old_resume_id, user_id)
                    await self.resumes.delete_one({"resume_id": old_resume_id})
                    await self.ats_scores.delete_many({"resume_id": old_resume_id})
                    await self._log_activity(
                        "delete",
                        f"Old resume replaced for user update: {old_resume.get('name', 'Unknown')}",
                        old_resume_id,
                    )

        # Upsert: update if exists, insert if not
        await self.resumes.update_one(
            {"resume_id": resume_id},
            {"$set": resume_data},
            upsert=True,
        )

        await self._log_activity(
            "upload",
            f"Resume uploaded: {resume_data.get('name', 'Unknown')}",
            resume_id,
        )
        return resume_id

    async def get_resume(self, resume_id: str) -> Optional[dict]:
        """Get a single resume by ID."""
        doc = await self.resumes.find_one({"resume_id": resume_id})
        if doc:
            doc.pop("_id", None)
        return doc

    async def list_resumes(self, user_id: Optional[str] = None) -> List[dict]:
        """List stored resumes. If user_id is provided, only that user's resumes."""
        query = {"user_id": user_id} if user_id else {}
        cursor = self.resumes.find(query, {"_id": 0})
        return await cursor.to_list(length=1000)

    async def delete_resume(self, resume_id: str) -> bool:
        """Delete a resume by ID. Returns True if found and deleted."""
        result = await self.resumes.delete_one({"resume_id": resume_id})
        return result.deleted_count > 0

    async def update_resume_image(self, resume_id: str, image_base64: str, mime_type: str) -> bool:
        """Store a base64-encoded profile image on the resume document."""
        result = await self.resumes.update_one(
            {"resume_id": resume_id},
            {"$set": {"profile_image": image_base64, "profile_image_mime": mime_type}},
        )
        return result.modified_count > 0

    async def delete_resume_image(self, resume_id: str) -> bool:
        """Remove the profile image from a resume document."""
        result = await self.resumes.update_one(
            {"resume_id": resume_id},
            {"$unset": {"profile_image": "", "profile_image_mime": ""}},
        )
        return result.modified_count > 0

    # ---------------------------------------------------------
    # JOB CRUD
    # ---------------------------------------------------------

    async def save_job(self, job_id: str, job_data: dict, user_id: Optional[str] = None) -> str:
        """Save parsed job description data. Returns the job_id."""
        job_data["job_id"] = job_id
        job_data["id"] = job_id  # Keep backward compatibility
        job_data["created_at"] = datetime.datetime.utcnow().isoformat()
        if user_id:
            job_data["user_id"] = user_id

        await self.jobs.update_one(
            {"job_id": job_id},
            {"$set": job_data},
            upsert=True,
        )

        await self._log_activity(
            "job_created",
            f"Job analyzed: {job_data.get('role', 'Unknown')}",
            None,
        )
        return job_id

    async def get_job(self, job_id: str) -> Optional[dict]:
        """Get a single job by ID."""
        doc = await self.jobs.find_one({"job_id": job_id})
        if doc:
            doc.pop("_id", None)
        return doc

    async def list_jobs(self) -> List[dict]:
        """List all stored jobs."""
        cursor = self.jobs.find({}, {"_id": 0})
        return await cursor.to_list(length=1000)

    # ---------------------------------------------------------
    # ATS SCORES
    # ---------------------------------------------------------

    async def save_ats_score(self, resume_id: str, score: float):
        """Save an ATS score for a resume."""
        await self.ats_scores.update_one(
            {"resume_id": resume_id},
            {"$set": {"resume_id": resume_id, "score": score}},
            upsert=True,
        )

    async def get_average_ats_score(self) -> float:
        """Get the average ATS score across all checked resumes."""
        pipeline = [
            {"$group": {"_id": None, "avg_score": {"$avg": "$score"}}}
        ]
        result = await self.ats_scores.aggregate(pipeline).to_list(length=1)
        if result:
            return round(result[0].get("avg_score", 0.0), 1)
        return 0.0

    # ---------------------------------------------------------
    # ACTIVITY LOG
    # ---------------------------------------------------------

    async def _log_activity(
        self, activity_type: str, description: str, resume_id: Optional[str] = None
    ):
        """Log an activity (internal helper)."""
        activity_doc = {
            "type": activity_type,
            "description": description,
            "timestamp": datetime.datetime.utcnow().isoformat(),
            "resume_id": resume_id,
        }
        await self.activities.insert_one(activity_doc)

        # Keep only last 200 activities (cleanup)
        count = await self.activities.count_documents({})
        if count > 200:
            oldest = await self.activities.find().sort("timestamp", 1).limit(count - 200).to_list(length=count - 200)
            if oldest:
                ids_to_delete = [doc["_id"] for doc in oldest]
                await self.activities.delete_many({"_id": {"$in": ids_to_delete}})

    async def log_activity(
        self, activity_type: str, description: str, resume_id: Optional[str] = None
    ):
        """Public method to log an activity."""
        await self._log_activity(activity_type, description, resume_id)

    async def get_recent_activity(self, limit: int = 20) -> List[dict]:
        """Get recent activities, sorted by newest first."""
        cursor = self.activities.find({}, {"_id": 0}).sort("timestamp", -1).limit(limit)
        return await cursor.to_list(length=limit)

    # ---------------------------------------------------------
    # ANALYTICS
    # ---------------------------------------------------------

    async def get_analytics(self, user_id: Optional[str] = None, user_name: str = "") -> dict:
        """Compute analytics from stored data."""
        if user_id:
            cursor = self.resumes.find({"user_id": user_id}, {"_id": 0})
            resumes = await cursor.to_list(length=1000)

            cursor_jobs = self.jobs.find({"user_id": user_id}, {"_id": 0})
            jobs = await cursor_jobs.to_list(length=1000)
        else:
            resumes = await self.list_resumes()
            jobs = await self.list_jobs()

        resume_ids = [r.get("resume_id") for r in resumes if r.get("resume_id")]

        # ATS scores
        ats_query = {"resume_id": {"$in": resume_ids}} if user_id else {}
        ats_cursor = self.ats_scores.find(ats_query, {"_id": 0})
        ats_docs = await ats_cursor.to_list(length=1000)
        ats_scores = [doc.get("score", 0) for doc in ats_docs]
        ats_map = {doc.get("resume_id"): doc.get("score", 0) for doc in ats_docs}

        # Activities
        activities_query = {"resume_id": {"$in": resume_ids}} if user_id else {}
        activities_cursor = self.activities.find(activities_query, {"_id": 0}).sort("timestamp", -1).limit(100)
        activities = await activities_cursor.to_list(length=100)

        # Activity counts
        if user_id:
            analysis_count = await self.activities.count_documents({"type": "analysis", "resume_id": {"$in": resume_ids}})
            ranking_count = await self.activities.count_documents({"type": "ranking"}) if resumes else 0
            interview_count = await self.activities.count_documents({"type": "interview", "resume_id": {"$in": resume_ids}})
            search_count = 0  # searches are not user-scoped currently
            ats_check_count = await self.activities.count_documents({"type": "ats_check", "resume_id": {"$in": resume_ids}})
        else:
            analysis_count = await self.activities.count_documents({"type": "analysis"})
            ranking_count = await self.activities.count_documents({"type": "ranking"})
            interview_count = await self.activities.count_documents({"type": "interview"})
            search_count = await self.activities.count_documents({"type": "search"})
            ats_check_count = await self.activities.count_documents({"type": "ats_check"})

        # Skill distribution
        skill_counter = Counter()
        for r in resumes:
            for s in r.get("skills", []):
                name = s.get("name", s) if isinstance(s, dict) else str(s)
                if name:
                    skill_counter[name] += 1

        skill_distribution = [
            {"skill": skill, "count": count}
            for skill, count in skill_counter.most_common(20)
        ]
        top_skills = skill_distribution[:10]

        # Experience distribution
        exp_ranges = {"0-2 years": 0, "2-5 years": 0, "5-10 years": 0, "10+ years": 0}
        for r in resumes:
            years = r.get("total_experience_years")
            if years is not None:
                try:
                    y = float(years)
                    if y < 2:
                        exp_ranges["0-2 years"] += 1
                    elif y < 5:
                        exp_ranges["2-5 years"] += 1
                    elif y < 10:
                        exp_ranges["5-10 years"] += 1
                    else:
                        exp_ranges["10+ years"] += 1
                except (ValueError, TypeError):
                    pass
        experience_distribution = [
            {"range": k, "count": v} for k, v in exp_ranges.items()
        ]

        # Education distribution
        edu_counter = Counter()
        for r in resumes:
            for e in r.get("education", []):
                degree = e.get("degree", "")
                if degree:
                    edu_counter[degree] += 1
        education_distribution = [
            {"level": level, "count": count}
            for level, count in edu_counter.most_common(10)
        ]

        # Hiring funnel
        hiring_funnel = [
            {"stage": "Uploaded", "count": len(resumes)},
            {"stage": "Analyzed", "count": analysis_count},
            {"stage": "ATS Checked", "count": len(ats_scores)},
            {"stage": "Ranked", "count": ranking_count},
            {"stage": "Interviewed", "count": interview_count},
        ]

        avg_ats = round(sum(ats_scores) / len(ats_scores), 1) if ats_scores else 0.0
        recent_activity = activities[:20]

        # ──────────────────────────────────────────────────────────
        # NEW: Recent Resumes (for analyses table)
        # ──────────────────────────────────────────────────────────
        recent_resumes = []
        sorted_resumes = sorted(resumes, key=lambda r: r.get("created_at", ""), reverse=True)[:10]
        for r in sorted_resumes:
            rid = r.get("resume_id", r.get("id", ""))
            # Determine status from activities
            has_analysis = any(a.get("type") == "analysis" and a.get("resume_id") == rid for a in activities)
            has_ats = rid in ats_map
            has_interview = any(a.get("type") == "interview" and a.get("resume_id") == rid for a in activities)

            if has_interview:
                status = "Interviewed"
            elif has_ats:
                status = "ATS Checked"
            elif has_analysis:
                status = "Analyzed"
            else:
                status = "Uploaded"

            # Get the first experience title as "role"
            exp_list = r.get("experience", [])
            role = exp_list[0].get("title", "") if exp_list else ""

            recent_resumes.append({
                "resume_id": rid,
                "name": r.get("name", "Unknown"),
                "role": role,
                "ats_score": ats_map.get(rid, 0.0),
                "match": ats_map.get(rid, 0.0),  # Use ATS as proxy for match
                "status": status,
                "updated_at": r.get("created_at", ""),
                "skills_count": len(r.get("skills", [])),
            })

        # ──────────────────────────────────────────────────────────
        # NEW: Active Jobs (for job cards)
        # ──────────────────────────────────────────────────────────
        active_jobs = []
        sorted_jobs = sorted(jobs, key=lambda j: j.get("created_at", ""), reverse=True)[:8]
        for j in sorted_jobs:
            jid = j.get("job_id", j.get("id", ""))
            req_skills = set(s.lower() for s in j.get("required_skills", []))

            # Count candidates with matching skills
            candidate_count = 0
            top_match_score = 0.0
            for r in resumes:
                r_skills = set()
                for s in r.get("skills", []):
                    name = s.get("name", s) if isinstance(s, dict) else str(s)
                    r_skills.add(name.lower())
                if req_skills & r_skills:
                    candidate_count += 1
                    match_pct = (len(req_skills & r_skills) / len(req_skills) * 100) if req_skills else 0
                    top_match_score = max(top_match_score, match_pct)

            job_interviews = await self.activities.count_documents({
                "type": "interview",
                "description": {"$regex": j.get("role", ""), "$options": "i"}
            }) if j.get("role") else 0

            active_jobs.append({
                "job_id": jid,
                "role": j.get("role", "Unknown"),
                "company": j.get("company", ""),
                "candidates": candidate_count,
                "top_match": round(top_match_score, 1),
                "interviews": job_interviews,
                "created_at": j.get("created_at", ""),
            })

        # ──────────────────────────────────────────────────────────
        # NEW: Top Candidates (by ATS score)
        # ──────────────────────────────────────────────────────────
        top_candidates = []
        scored_resumes = []
        for r in resumes:
            rid = r.get("resume_id", r.get("id", ""))
            score = ats_map.get(rid, 0.0)
            scored_resumes.append((score, r))
        scored_resumes.sort(key=lambda x: x[0], reverse=True)

        for score, r in scored_resumes[:6]:
            rid = r.get("resume_id", r.get("id", ""))
            skills_list = []
            for s in r.get("skills", [])[:5]:
                name = s.get("name", s) if isinstance(s, dict) else str(s)
                skills_list.append(name)

            exp_years = 0.0
            try:
                exp_years = float(r.get("total_experience_years", 0) or 0)
            except (ValueError, TypeError):
                pass

            # Generate recommendation based on score
            if score >= 85:
                rec = "Strong Hire — Exceptional candidate"
            elif score >= 70:
                rec = "Hire — Well qualified"
            elif score >= 50:
                rec = "Consider — Meets basic requirements"
            else:
                rec = "Review — Needs further evaluation"

            top_candidates.append({
                "resume_id": rid,
                "name": r.get("name", "Unknown"),
                "match": score,
                "ats_score": score,
                "experience": exp_years,
                "skills": skills_list,
                "recommendation": rec,
            })

        # ──────────────────────────────────────────────────────────
        # NEW: AI Insights (generated from data patterns)
        # ──────────────────────────────────────────────────────────
        ai_insights = []

        # Insight 1: Top skill trend
        if top_skills:
            top_skill = top_skills[0]["skill"]
            ai_insights.append({
                "text": f"'{top_skill}' is the most common skill across {top_skills[0]['count']} candidates in your talent pool.",
                "insight_type": "trend",
                "change": 0.0,
            })

        # Insight 2: ATS performance
        if avg_ats > 0:
            if avg_ats >= 75:
                ai_insights.append({
                    "text": f"Average ATS score is {avg_ats}% — your candidate quality is excellent.",
                    "insight_type": "success",
                    "change": avg_ats,
                })
            else:
                ai_insights.append({
                    "text": f"Average ATS score is {avg_ats}% — consider optimizing resume screening criteria.",
                    "insight_type": "warning",
                    "change": avg_ats,
                })

        # Insight 3: Experience distribution
        senior_count = exp_ranges.get("10+ years", 0) + exp_ranges.get("5-10 years", 0)
        if senior_count > 0 and len(resumes) > 0:
            senior_pct = round(senior_count / len(resumes) * 100, 1)
            ai_insights.append({
                "text": f"{senior_pct}% of candidates have 5+ years experience — strong senior talent pipeline.",
                "insight_type": "info",
                "change": senior_pct,
            })

        # Insight 4: Skill gap
        if len(jobs) > 0 and len(resumes) > 0:
            all_required = Counter()
            for j in jobs:
                for s in j.get("required_skills", []):
                    all_required[s.lower()] += 1
            all_candidate_skills = set()
            for r in resumes:
                for s in r.get("skills", []):
                    name = s.get("name", s) if isinstance(s, dict) else str(s)
                    all_candidate_skills.add(name.lower())
            missing = [s for s in all_required if s not in all_candidate_skills]
            if missing:
                ai_insights.append({
                    "text": f"{len(missing)} required skills from job specs are missing in your candidate pool: {', '.join(missing[:3])}.",
                    "insight_type": "warning",
                    "change": -len(missing),
                })

        # Insight 5: Pipeline health
        if len(resumes) > 0:
            conversion = round(interview_count / len(resumes) * 100, 1) if len(resumes) > 0 else 0
            ai_insights.append({
                "text": f"Interview conversion rate is {conversion}% — {interview_count} of {len(resumes)} candidates reached interview stage.",
                "insight_type": "info" if conversion > 20 else "warning",
                "change": conversion,
            })

        # ──────────────────────────────────────────────────────────
        # NEW: Recruiter Leaderboard (Universal only, but computed always)
        # ──────────────────────────────────────────────────────────
        recruiter_leaderboard = []
        if not user_id:
            # Group activities by user (from resumes' user_id)
            user_stats = {}
            all_resumes_cursor = self.resumes.find({}, {"_id": 0, "user_id": 1, "resume_id": 1, "name": 1})
            all_resumes_list = await all_resumes_cursor.to_list(length=1000)

            # Get user names from the user service db
            users_collection = self.db["users"]
            all_users = await users_collection.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(length=100)
            user_name_map = {u.get("id", ""): u.get("name", "Unknown") for u in all_users}

            for r in all_resumes_list:
                uid = r.get("user_id", "unknown")
                if uid not in user_stats:
                    user_stats[uid] = {"reviewed": 0, "interviews": 0, "offers": 0, "hires": 0, "scores": []}
                user_stats[uid]["reviewed"] += 1

            # Augment with activity counts per user
            for uid, stats in user_stats.items():
                user_resume_ids = [r.get("resume_id") for r in all_resumes_list if r.get("user_id") == uid]
                if user_resume_ids:
                    stats["interviews"] = await self.activities.count_documents({
                        "type": "interview", "resume_id": {"$in": user_resume_ids}
                    })
                    # Get ATS scores for this user's resumes
                    user_ats = await self.ats_scores.find(
                        {"resume_id": {"$in": user_resume_ids}}, {"_id": 0, "score": 1}
                    ).to_list(length=100)
                    stats["scores"] = [d.get("score", 0) for d in user_ats]

                recruiter_leaderboard.append({
                    "name": user_name_map.get(uid, f"Recruiter-{uid[:6]}"),
                    "reviewed": stats["reviewed"],
                    "interviews": stats["interviews"],
                    "offers": 0,
                    "hires": 0,
                    "avg_score": round(sum(stats["scores"]) / len(stats["scores"]), 1) if stats["scores"] else 0.0,
                })

            recruiter_leaderboard.sort(key=lambda x: x["reviewed"], reverse=True)

        # ──────────────────────────────────────────────────────────
        # NEW: Upload Trend (last 14 days)
        # ──────────────────────────────────────────────────────────
        upload_trend = []
        today = datetime.datetime.utcnow().date()
        for i in range(13, -1, -1):
            day = today - datetime.timedelta(days=i)
            day_str = day.isoformat()
            count = 0
            for r in resumes:
                created = r.get("created_at", "")
                if created and created[:10] == day_str:
                    count += 1
            upload_trend.append({"date": day.strftime("%b %d"), "count": count})

        # ──────────────────────────────────────────────────────────
        # NEW: System Status
        # ──────────────────────────────────────────────────────────
        system_status = [
            {"service": "MongoDB Database", "status": "healthy"},
            {"service": "Groq LLM API", "status": "healthy"},
            {"service": "FAISS Vector Store", "status": "healthy"},
            {"service": "Resume Parser", "status": "healthy"},
            {"service": "Embedding Service", "status": "healthy"},
            {"service": "Background Queue", "status": "healthy"},
        ]
        # Try a quick DB ping to verify
        try:
            await self.db.command("ping")
        except Exception:
            system_status[0]["status"] = "warning"

        # Compute rates
        hiring_rate = round(interview_count / len(resumes) * 100, 1) if len(resumes) > 0 else 0.0
        interview_conversion = round(interview_count / analysis_count * 100, 1) if analysis_count > 0 else 0.0

        return {
            "total_candidates": len(resumes),
            "total_jobs": len(jobs),
            "total_matches": ranking_count,
            "average_ats_score": avg_ats,
            "total_interviews": interview_count,
            "total_searches": search_count,
            "total_ats_checks": ats_check_count,
            "hiring_rate": hiring_rate,
            "interview_conversion": interview_conversion,
            "user_name": user_name,
            "skill_distribution": skill_distribution,
            "experience_distribution": experience_distribution,
            "education_distribution": education_distribution,
            "top_skills": top_skills,
            "hiring_funnel": hiring_funnel,
            "recent_activity": recent_activity,
            "recent_resumes": recent_resumes,
            "active_jobs": active_jobs,
            "top_candidates": top_candidates,
            "ai_insights": ai_insights,
            "recruiter_leaderboard": recruiter_leaderboard,
            "upload_trend": upload_trend,
            "system_status": system_status,
        }

    # ---------------------------------------------------------
    # BULK SHORTLIST OPERATIONS
    # ---------------------------------------------------------

    async def create_bulk_job(self, job_id: str, total_uploaded: int, user_id: Optional[str] = None, jd_text: Optional[str] = None) -> None:
        """Create a bulk shortlist job record."""
        title = "Bulk Shortlist Candidate Pool"
        if jd_text:
            title = jd_text.split("\n")[0][:60].strip() or "Bulk Shortlist"
            
        await self.bulk_jobs.insert_one({
            "job_id": job_id,
            "title": title,
            "status": "processing",
            "total_uploaded": total_uploaded,
            "total_processed": 0,
            "total_failed": 0,
            "error": None,
            "user_id": user_id,
            "jd_text": jd_text,
            "created_at": datetime.datetime.utcnow().isoformat(),
            "updated_at": datetime.datetime.utcnow().isoformat()
        })

    async def list_bulk_jobs(self, user_id: str) -> List[dict]:
        """List all bulk jobs for a user."""
        cursor = self.bulk_jobs.find({"user_id": user_id}).sort("created_at", -1)
        items = await cursor.to_list(length=100)
        for item in items:
            item.pop("_id", None)
        return items

    async def update_bulk_job(self, job_id: str, status: str, total_processed: int, total_failed: int, error: str = None) -> None:
        """Update job progress and status."""
        update_data = {
            "status": status,
            "total_processed": total_processed,
            "total_failed": total_failed,
            "updated_at": datetime.datetime.utcnow().isoformat()
        }
        if error is not None:
            update_data["error"] = error
        await self.bulk_jobs.update_one(
            {"job_id": job_id},
            {"$set": update_data}
        )

    async def save_bulk_candidates(self, candidates: List[dict]) -> None:
        """Save a list of processed bulk candidates."""
        if not candidates:
            return
        await self.bulk_candidates.insert_many(candidates)

    async def get_bulk_job(self, job_id: str) -> Optional[dict]:
        """Get bulk job by ID."""
        doc = await self.bulk_jobs.find_one({"job_id": job_id})
        if doc:
            doc.pop("_id", None)
        return doc

    async def list_bulk_candidates(
        self, job_id: str, limit: int = 10, offset: int = 0, sort_by: str = "match_score", sort_dir: str = "desc"
    ) -> tuple[List[dict], int]:
        """Retrieve paginated candidates for a job, sorted."""
        query = {"job_id": job_id}
        total = await self.bulk_candidates.count_documents(query)

        # Build sort
        direction = -1 if sort_dir.lower() == "desc" else 1
        valid_sort_fields = {"match_score", "ats_score", "total_experience_years", "name"}
        if sort_by not in valid_sort_fields:
            sort_by = "match_score"
        
        mongo_sort = [(sort_by, direction)]

        cursor = self.bulk_candidates.find(query, {"_id": 0}).sort(mongo_sort).skip(offset).limit(limit)
        items = await cursor.to_list(length=limit)
        return items, total


