#!/usr/bin/env python3
import json
import csv
import re
import os
import sys
from datetime import datetime

# Required header for hackathon submission
REQUIRED_HEADER = ["candidate_id", "rank", "score", "reasoning"]

def parse_date(d_str):
    if not d_str:
        return None
    try:
        return datetime.strptime(d_str, "%Y-%m-%d")
    except Exception:
        return None

def is_honeypot(cand):
    skills = cand.get("skills", [])
    history = cand.get("career_history", [])
    
    # Honeypot Check 1: Expert proficiency in 3 or more skills with 0 months used
    expert_0_months = sum(1 for s in skills if s.get("proficiency", "").lower() == "expert" and s.get("duration_months", 0) == 0)
    if expert_0_months >= 3:
        return True, f"profile shows {expert_0_months} expert skills with 0 months of use (impossible profile)"
        
    # Honeypot Check 2: Experience duration exceeds years elapsed since company start_date
    for exp in history:
        start = parse_date(exp.get("start_date"))
        end = parse_date(exp.get("end_date"))
        dur = exp.get("duration_months", 0)
        if start:
            if end:
                diff_months = (end.year - start.year) * 12 + (end.month - start.month)
                if dur > diff_months + 6:
                    return True, f"claims to work {dur} months between {exp.get('start_date')} and {exp.get('end_date')} (impossible range)"
            else:
                # Current job, assume current date is June 2026
                max_possible_months = (2026 - start.year) * 12 + (6 - start.month)
                if dur > max_possible_months + 6:
                    return True, f"claims to work {dur} months since {exp.get('start_date')} at {exp.get('company')} (impossible timeline)"
                
    return False, ""

def calculate_score(cand):
    profile = cand.get("profile") or {}
    skills = cand.get("skills", [])
    history = cand.get("career_history", [])
    signals = cand.get("redrob_signals", {})
    
    # Start with base score
    score = 0.0
    
    # ----------------------------------------------------
    # 1. Honeypot check
    # ----------------------------------------------------
    honeypot, honeypot_reason = is_honeypot(cand)
    if honeypot:
        return 0.0, honeypot_reason, True
        
    reasons = []
    
    # ----------------------------------------------------
    # 2. Location Check (Pune/Noida, India hybrid)
    # ----------------------------------------------------
    country = str(profile.get("country", "")).lower()
    location = str(profile.get("location", "")).lower()
    willing_relocate = signals.get("willing_to_relocate", False)
    
    in_india = (country == "india" or location in {"pune", "noida", "bangalore", "delhi", "delhi ncr", "mumbai", "hyderabad", "gurgaon", "chennai", "kolkata", "jaipur", "coimbatore", "chandigarh", "vizag"})
    preferred_location = (location in {"pune", "noida", "delhi ncr", "gurgaon", "delhi"})
    
    location_score = 0.0
    if preferred_location:
        location_score = 1.0
        reasons.append(f"based in preferred location ({profile.get('location')})")
    elif in_india:
        if willing_relocate:
            location_score = 0.8
            reasons.append("located in India and willing to relocate")
        else:
            location_score = 0.5
            reasons.append(f"based in India ({profile.get('location')})")
    else:
        # Non-India profile penalty
        location_score = 0.1
        reasons.append(f"remote candidate based in {profile.get('location', 'outside India')}")
        
    score += location_score * 10
    
    # ----------------------------------------------------
    # 3. Experience Match Check (Target: 5-9 years)
    # ----------------------------------------------------
    exp_years = profile.get("years_of_experience") or 0.0
    exp_score = 0.0
    
    if 6.0 <= exp_years <= 8.0:
        exp_score = 1.0
        reasons.append(f"has ideal experience of {exp_years} years")
    elif 5.0 <= exp_years <= 9.0:
        exp_score = 0.8
        reasons.append(f"matches experience requirement with {exp_years} years")
    elif 3.0 <= exp_years < 5.0:
        exp_score = 0.4
        reasons.append(f"more junior experience level of {exp_years} years")
    elif 9.0 < exp_years <= 12.0:
        exp_score = 0.6
        reasons.append(f"more senior experience level of {exp_years} years")
    else:
        exp_score = 0.1
        reasons.append(f"non-matching experience level of {exp_years} years")
        
    score += exp_score * 15

    # ----------------------------------------------------
    # 3.1 Advanced Disqualifiers / Penalties
    # ----------------------------------------------------
    skill_names = {str(s.get("name", "")).lower() for s in skills}

    # Check 3.1.1: Pure Research Environment (no production deployment)
    all_research = True if len(history) > 0 else False
    for exp in history:
        title = str(exp.get("title", "")).lower()
        if not any(kw in title for kw in ["research", "fellow", "postdoc", "academic", "phd", "scientist"]):
            all_research = False
            break
        if any(kw in title for kw in ["engineer", "developer", "programmer", "architect"]):
            all_research = False
            break
            
    if all_research and len(history) > 0:
        score -= 20.0
        reasons.append("has a career background entirely in pure research/academic environments without production deployment experience")

    # Check 3.1.2: Recent LangChain/OpenAI only (lacking pre-LLM ML/IR experience)
    has_recent_llm = any(kw in name for name in skill_names for kw in ["langchain", "openai", "gpt", "prompt engineering", "claude", "llm"])
    has_pre_llm = any(kw in name for name in skill_names for kw in ["scikit-learn", "tensorflow", "pytorch", "nlp", "information retrieval", "elasticsearch", "solr", "xgboost", "machine learning", "data science", "spacy", "nltk", "bm25", "faiss"])
    if has_recent_llm and not has_pre_llm:
        score -= 15.0
        reasons.append("AI experience consists primarily of recent LLM APIs/frameworks without foundational pre-LLM ML or retrieval experience")

    # Check 3.1.3: Senior role without coding in last 18 months
    current_job = next((j for j in history if j.get("is_current")), None)
    if current_job:
        curr_title = str(current_job.get("title", "")).lower()
        curr_dur = current_job.get("duration_months", 0)
        is_non_coding_title = any(kw in curr_title for kw in ["architect", "manager", "director", "scrum master", "lead developer", "tech lead"])
        if is_non_coding_title and curr_dur >= 18:
            score -= 10.0
            reasons.append(f"currently in a non-coding '{current_job.get('title')}' role for {curr_dur} months (potential lack of recent production coding)")

    # Check 3.1.4: Title Chaser (changing companies every 1.5 years / 18 months on average)
    if len(history) >= 3:
        avg_duration = sum(j.get("duration_months", 0) for j in history) / len(history)
        if avg_duration < 18.0:
            score -= 10.0
            reasons.append(f"career trajectory shows frequent company changes (averaging {avg_duration:.1f} months per role)")

    # Check 3.1.5: CV/Speech/Robotics focus without significant NLP/IR exposure
    has_cv_speech = any(kw in name for name in skill_names for kw in ["opencv", "yolo", "cnn", "image classification", "computer vision", "asr", "speech", "tts", "robotics"])
    has_nlp_ir = any(kw in name for name in skill_names for kw in ["nlp", "embeddings", "vector search", "retrieval", "elasticsearch", "pinecone", "weaviate", "milvus", "rag", "information retrieval", "bm25", "search", "llamaindex", "langchain"])
    if has_cv_speech and not has_nlp_ir:
        score -= 15.0
        reasons.append("primary expertise is in computer vision or speech processing without significant NLP or Information Retrieval (IR) experience")

    # ----------------------------------------------------
    # 4. Product vs. Service Company Check
    # ----------------------------------------------------
    service_companies = {
        "tcs", "tata consultancy services", "infosys", "wipro", "accenture", 
        "cognizant", "capgemini", "tech mahindra", "mphasis", "l&t infotech",
        "hcl", "hcl technologies", "ltts", "mindtree", "ust global", "wipro limited"
    }
    
    total_companies = 0
    service_company_count = 0
    product_company_count = 0
    
    for job in history:
        comp = str(job.get("company", "")).lower()
        if not comp:
            continue
        total_companies += 1
        
        is_service = any(srv in comp for srv in service_companies) or "services" in comp or "consulting" in comp
        if is_service:
            service_company_count += 1
        else:
            product_company_count += 1
            
    company_score = 1.0
    if total_companies > 0:
        if service_company_count == total_companies:
            # Pure service company background penalty
            company_score = 0.2
            reasons.append("career background is entirely within service/consulting companies (e.g. TCS/Infosys)")
        elif product_company_count > 0:
            company_score = 1.0
            reasons.append("has strong product-company engineering background")
    else:
        company_score = 0.5
        
    score += company_score * 15

    # ----------------------------------------------------
    # 5. Role / Title Relevance Check
    # ----------------------------------------------------
    # Prevent keyword stuffing from unrelated titles (e.g. Marketing, Sales)
    current_title = str(profile.get("current_title", "")).lower()
    
    role_keywords = {
        "ai engineer", "machine learning", "ml engineer", "nlp", "nlp engineer",
        "data scientist", "data science", "applied ml", "search engineer", 
        "information retrieval", "backend engineer", "software engineer", "full stack"
    }
    
    disallowed_role_keywords = {
        "marketing", "sales", "hr", "recruiter", "manager", "designer", 
        "product manager", "analyst", "content", "business developer", "accountant", "customer support"
    }
    
    title_score = 0.5
    if current_title:
        has_allowed = any(kw in current_title for kw in role_keywords)
        has_disallowed = any(kw in current_title for kw in disallowed_role_keywords)
        
        if has_allowed and not has_disallowed:
            title_score = 1.0
            reasons.append(f"currently works in relevant role: '{profile.get('current_title')}'")
        elif has_disallowed:
            title_score = 0.05
            reasons.append(f"unrelated current role title: '{profile.get('current_title')}' (potential keyword-stuffer)")
        else:
            title_score = 0.6
            reasons.append(f"current title is adjacent: '{profile.get('current_title')}'")
            
    score += title_score * 15

    # ----------------------------------------------------
    # 6. Technical Skills Match
    # ----------------------------------------------------
    # Required areas:
    # 1. Embeddings / Sentence Transformers / Dense Retrieval
    # 2. Vector DBs (Pinecone, Milvus, Weaviate, Qdrant, FAISS, Elasticsearch)
    # 3. Evaluation Frameworks (NDCG, MRR, MAP, ranking)
    # 4. Python
    
    embed_matched = any(kw in name for name in skill_names for kw in ["embedding", "sentence-transformer", "retrieval", "semantic search", "bge", "e5", "dense retrieval"])
    vector_matched = any(kw in name for name in skill_names for kw in ["pinecone", "weaviate", "qdrant", "milvus", "elasticsearch", "faiss", "vector search", "opensearch", "hybrid search", "pgvector"])
    eval_matched = any(kw in name for name in skill_names for kw in ["ndcg", "mrr", "map", "eval", "ranking", "a/b test", "learning to rank", "ndcg@"])
    python_matched = "python" in skill_names
    
    tech_score = 0.0
    matched_areas = []
    if embed_matched:
        tech_score += 0.35
        matched_areas.append("embeddings/retrieval")
    if vector_matched:
        tech_score += 0.35
        matched_areas.append("vector databases")
    if eval_matched:
        tech_score += 0.20
        matched_areas.append("ranking evaluation")
    if python_matched:
        tech_score += 0.10
        matched_areas.append("Python programming")
        
    if matched_areas:
        reasons.append(f"possesses critical skills in {', '.join(matched_areas)}")
    else:
        reasons.append("lacks required core technical skills")
        
    score += tech_score * 25

    # ----------------------------------------------------
    # 7. Redrob Behavioral Engagement Signals
    # ----------------------------------------------------
    # Profile activity
    last_act = parse_date(signals.get("last_active_date"))
    response_rate = signals.get("recruiter_response_rate", 0.0)
    open_to_work = signals.get("open_to_work_flag", False)
    
    active_score = 1.0
    if last_act:
        days_inactive = (datetime(2026, 6, 26) - last_act).days
        if days_inactive > 180: # 6 months
            active_score -= 0.6
            reasons.append("candidate has been inactive for over 6 months")
        elif days_inactive < 30:
            active_score += 0.1
            reasons.append("highly active recently")
            
    if response_rate < 0.20:
        active_score -= 0.4
        reasons.append("very low recruiter message response rate")
    elif response_rate > 0.70:
        active_score += 0.1
        reasons.append("exceptional recruiter engagement rates")
        
    if open_to_work:
        active_score += 0.1
        
    active_score = max(0.1, min(1.2, active_score))
    score = score * active_score
    
    # ----------------------------------------------------
    # 8. Compile reasoning (Dynamic, fact-based, non-templated)
    # ----------------------------------------------------
    matching_skills_found = []
    for skill_name_target in ["Pinecone", "Weaviate", "Qdrant", "Milvus", "Elasticsearch", "FAISS", "Python", "PyTorch", "TensorFlow", "NLP", "RAG", "LlamaIndex", "LangChain", "Sentence Transformers", "BM25", "Learning to Rank", "Embeddings"]:
        if any(s.get("name", "").lower() == skill_name_target.lower() for s in skills):
            matching_skills_found.append(skill_name_target)
            
    loc_str = ""
    if preferred_location:
        loc_str = f"based in preferred hybrid location ({profile.get('location')})"
    elif in_india:
        if willing_relocate:
            loc_str = "located in India and willing to relocate to Noida/Pune"
        else:
            loc_str = f"based in India ({profile.get('location')})"
    else:
        loc_str = f"located outside India ({profile.get('location')})"
        
    bg_str = ""
    if service_company_count == total_companies and total_companies > 0:
        bg_str = "career background is entirely within service companies"
    elif product_company_count > 0:
        prod_company = next((j.get("company") for j in history if not any(srv in str(j.get("company", "")).lower() for srv in service_companies)), "product firms")
        bg_str = f"shipped software at product companies like {prod_company}"
    else:
        bg_str = "standard software engineering background"
        
    sentence_1 = f"Senior AI Engineer candidate with {exp_years} years of experience, {loc_str}."
    
    sentence_2 = ""
    if matching_skills_found:
        skills_phrase = ", ".join(matching_skills_found[:3])
        sentence_2 = f" Demonstrates hands-on experience with {skills_phrase}."
        
    sentence_3 = ""
    if last_act:
        days_inactive = (datetime(2026, 6, 26) - last_act).days
        if days_inactive > 180:
            sentence_3 = " Note: low availability due to inactivity over 6 months."
        elif response_rate < 0.20:
            sentence_3 = " Note: low responsiveness to recruiter messages."
        elif response_rate > 0.70:
            sentence_3 = " High responsiveness and platform engagement."
            
    text_reason = f"{sentence_1}{sentence_2}{sentence_3}".strip()
        
    # Standardize final score to range [0.0, 1.0]
    final_score = min(1.0, max(0.0, score / 100.0))
    return final_score, text_reason, False

def process_and_rank(candidates_file, output_file):
    print("Loading candidate pool...")
    ranked_candidates = []
    
    count = 0
    honeypot_count = 0
    
    with open(candidates_file, "r", encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            cand = json.loads(line)
            cid = cand.get("candidate_id")
            
            score, reasoning, is_hp = calculate_score(cand)
            
            if is_hp:
                honeypot_count += 1
                # Skip honeypots from top 100 or assign 0 score
                score = 0.0
                
            ranked_candidates.append({
                "candidate_id": cid,
                "score": score,
                "reasoning": reasoning
            })
            count += 1
            if count % 10000 == 0:
                print(f"Processed {count} candidates...")
                
    print(f"Total processed: {count}. Skipped/filtered honeypots: {honeypot_count}.")
    
    # Sort:
    # 1. By score descending
    # 2. By candidate_id ascending (to break ties deterministically as required by validation)
    ranked_candidates.sort(key=lambda x: (-x["score"], x["candidate_id"]))
    
    # Take top 100 and assign ranks
    top_100 = []
    for idx, cand in enumerate(ranked_candidates[:100]):
        top_100.append([
            cand["candidate_id"],
            idx + 1,
            round(cand["score"], 4),
            cand["reasoning"]
        ])
        
    # Write to CSV
    print(f"Writing top 100 candidates to {output_file}...")
    with open(output_file, "w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(REQUIRED_HEADER)
        writer.writerows(top_100)
        
    print("Done! Submission CSV generated successfully.")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        # Default fallback paths for testing
        candidates_file = "/Users/shanikumar/Desktop/desk-26/April-26/riti/data_to_test_ai/India_runs_data_and_ai_challenge/candidates.jsonl"
        output_file = "/Users/shanikumar/Desktop/desk-26/April-26/riti/data_to_test_ai/India_runs_data_and_ai_challenge/team_antigravity.csv"
    else:
        candidates_file = sys.argv[1]
        output_file = sys.argv[2]
        
    process_and_rank(candidates_file, output_file)
