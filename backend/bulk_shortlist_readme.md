# Bulk Shortlist Engine - Technical Overview

This document provides a detailed explanation of the architecture, data pipeline, and performance optimization techniques used by the ZiuroHire **Bulk Shortlist** engine. It also walks through a real-world simulation of processing a CSV file containing **100,000 candidates**.

---

## 1. High-Level Architecture

The bulk shortlist feature uses an asynchronous, non-blocking pipeline built on **FastAPI** (Python web framework), **MongoDB Atlas** (persistent document storage), and **Groq LLM** (for unstructured document parsing).

```mermaid
graph TD
    A[Frontend Dashboard] -- Upload CSV/JSONL/PDFs --> B[FastAPI Endpoint: POST /bulk/upload]
    B -- Save to Temp Disk --> C[Temporary Storage]
    B -- Initialize Job Status --> D[(MongoDB: bulk_jobs)]
    B -- Trigger Background Task --> E[FastAPI BackgroundTasks Queue]
    E -- Run process_bulk_job_bg --> F[Engine Worker]
    F -- Stream Rows --> G[Candidate Stream Generator]
    G -- Parse Candidate Row --> H[AI Scoring & Evaluation]
    H -- Accumulate 1000 Records --> I[Batch Buffer]
    I -- Bulk Insert --> J[(MongoDB: bulk_candidates)]
    F -- Complete Job --> K[Update Job Status: completed]
    A -- Poll GET /bulk/status --> D
```

---

## 2. Key Processing Pipelines

### A. Asynchronous Queue Management
1. When files are uploaded, `POST /bulk/upload` writes them to a staged temporary folder (`app/uploads/bulk_temp/{job_id}`) on disk.
2. The server creates a job record in the `bulk_jobs` collection with status `"processing"`.
3. It hands off the job execution to FastAPI's asynchronous background task queue (`process_bulk_job_bg`) and **immediately returns** `200 OK` with the `job_id` to the browser.
4. The client polls the status of the job every `1.5` seconds to update the progress bar, allowing users to browse other parts of the SaaS platform without interrupting the process.

### B. Memory-Efficient Streaming (OOM Protection)
Loading a CSV with 100,000 candidates directly into server memory as a list would consume hundreds of megabytes of RAM and trigger Out-Of-Memory (OOM) crashes. 

To solve this, the engine uses **Python Generators (`yield`)**:
* Instead of reading the entire CSV file at once, the `stream_csv_candidates` generator reads, normalizes headers, parses, and yields **exactly one candidate row at a time**.
* The server memory remains constantly small (under 10MB) regardless of file size.

### C. Heuristic vs. LLM Match Evaluator
To ensure both speed and scale, the engine splits candidate scoring into two pipelines:
1. **Raw Document Resumes (PDF / Word)**: Handled by the `ResumeAgent` using **Groq (Llama 3.3 70B)** to parse the unstructured text, summarize experience, and identify gaps.
2. **Structured Bulk Lists (CSV / JSONL)**: Processed instantly in Python memory using compiled regex and keyword sets to skip expensive API network roundtrips.

---

## 3. Step 3: AI Scoring, Match Analysis & Verdicts

The matching engine uses the following calculations:

### Skill Matching
If a Job Description (JD) is provided, the engine normalizes the required skills and matches them against the candidate's skills:
$$\text{Match Score} = \left( \frac{\text{Number of Matched Required Skills}}{\text{Total Number of Required Skills in JD}} \right) \times 100$$

### ATS Score (Experience & Profile Density)
If no JD is provided, the ATS score serves as a proxy representing candidate experience density:
$$\text{ATS Score} = \min\left(100.0, \; 60.0 + \min(20.0, \; \text{Years of Exp} \times 2) + \min(20.0, \; \text{Number of Skills} \times 2)\right)$$

### Verdict Recommendations
Based on the computed **Match Score**, candidates receive one of four recommendations:
| Match Score Range | Verdict Recommendation |
| :--- | :--- |
| $\ge 80\%$ | **Highly Recommended** |
| $60\% - 79\%$ | **Recommended** |
| $40\% - 59\%$ | **Neutral** |
| $< 40\%$ | **Not Recommended** |

---

## 4. Bulk Write Batching (MongoDB Optimization)
Sending 100,000 insert requests individually to MongoDB is highly inefficient due to network overhead. The backend groups write operations:
* Candidates are processed and appended to a `batch_candidates` buffer.
* Once the buffer reaches `1000` items, the database client executes a single `insert_many(batch_candidates)` operation.
* This drops database communication overhead from **100,000 calls to exactly 100 writes**.
* To prevent infinite write loops and duplicate key collisions, if an insertion fails, the engine logs the write error and **guarantees that the buffer is cleared in a `finally` block**.

---

## 5. Walkthrough: Processing 100,000 Candidates Scenario

Suppose you upload a CSV file `100k_applicants.csv` containing 100,000 candidate profiles. Here is how the database and server coordinate the process:

### Step 1: Upload & Stage
* **0.0 - 0.5s**: The frontend uploads the file. The FastAPI router writes it as a temporary file on disk: `backend/app/uploads/bulk_temp/6db98645-8053-4086-aaa9-7ac12f7ae729/100k_applicants.csv`.
* **0.6s**: FastAPI initiates a background task and responds to the frontend. The dashboard changes status to "AI is processing all resumes..." and starts polling.

### Step 2: Stream & Score
* **0.7s - 15.0s**: The streaming generator scans the CSV headers. It maps candidate headers like *FullName* to *name*, *EmailAddress* to *email*, etc.
* The generator yields candidate 1. The scoring engine evaluates candidate 1 against the JD. It adds the candidate to `batch_candidates`.
* The generator yields candidate 2, evaluates, and appends.

### Step 3: Database Writes in Batches
* **Every ~1.5 seconds**: The buffer hits 1,000 items. The server executes a batch insert:
  ```python
  await db.bulk_candidates.insert_many(batch_candidates)
  ```
  The buffer is cleared, and `bulk_jobs` status is updated: `total_processed = 1000`.
* The frontend polls `/bulk/status/{job_id}` and shows `1%` completed.
* This repeats 100 times.

### Step 4: Completion & Clean Up
* **~2.5 minutes**: All 100,000 candidates are processed.
* The background worker updates `bulk_jobs` status to `"completed"`.
* The `finally` block deletes the temporary `100k_applicants.csv` from disk to conserve storage.
* The frontend reads `"completed"`, terminates polling, and fetches the top 20 candidates from MongoDB.

---

## 6. CSV Input Template Example

For optimal mapping, format your CSV file with headers similar to the example below:

```csv
Name,Email,Years of Experience,Skills,Education,Summary
Dev Pandey,dev.pandey@example.com,1.3,"Excel; Salesforce CRM; PostgreSQL; Scrum; HTML","M.E. - Tier-3 Engineering College","Software engineer with 1.3 years of experience across web, backend, and cloud systems."
Jane Doe,jane.doe@example.com,6.5,"Python; Go; Docker; Kubernetes; MongoDB","B.Tech - Computer Science","Experienced backend engineer specializing in cloud-native microservices."
John Smith,john.smith@example.com,4.0,"React; TypeScript; CSS; Tailwind; Next.js","BS - Information Technology","Frontend specialist focused on building fast, responsive, and beautiful user interfaces."
```

* **Skills**: Separate skills using semicolons (`;`), commas (`,`), or pipes (`|`).
* **Experience**: Input years of experience as integers or floats (e.g. `1.3`, `6`, `4.5`).
* **Headers**: The system is case-insensitive and automatically detects common synonyms (e.g., "Full Name", "E-mail", "Exp", "Qualifications").
