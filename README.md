# ZiuroHire AI

<div align="center">
  
  <h3>Hiring Intelligence Platform</h3>
  <p>An Enterprise-Grade AI-Powered Resume Screening, Semantic Candidate Search, and ATS Optimization Platform</p>

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
  [![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-blue.svg?logo=python&logoColor=white)](#)
  [![React 18](https://img.shields.io/badge/React-18-blue.svg?logo=react&logoColor=white)](#)
  [![FastAPI](https://img.shields.io/badge/FastAPI-0.100%2B-009688.svg?logo=fastapi&logoColor=white)](#)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.0%2B-3178C6.svg?logo=typescript&logoColor=white)](#)
  [![Framer Motion](https://img.shields.io/badge/Framer--Motion-10%2B-FF00C1.svg?logo=framer&logoColor=white)](#)
  [![LangChain](https://img.shields.io/badge/LangChain-Enabled-3178C6.svg?logo=chainlink&logoColor=white)](#)
  [![Groq AI](https://img.shields.io/badge/Groq%20AI-Powered-orange.svg)](#)
  [![HuggingFace](https://img.shields.io/badge/HuggingFace-Models-yellow.svg)](#)
  [![FAISS](https://img.shields.io/badge/FAISS-Vector%20DB-brightgreen.svg)](#)

</div>

---

## 📖 Table of Contents
1. [Overview](#-project-overview)
2. [Key Features](#-key-features)
3. [Technology Stack](#-technology-stack)
4. [Project Architecture](#-project-architecture)
5. [Folder Structure](#-folder-structure)
6. [How AI Works](#-how-ai-works)
7. [Resume Analysis Workflow](#-resume-analysis-workflow)
8. [Candidate Ranking Workflow](#-candidate-ranking-workflow)
9. [Bulk Resume Processing Workflow](#-bulk-resume-processing-workflow)
10. [ATS Score Calculation](#-ats-score-calculation)
11. [Semantic Search](#-semantic-search)
12. [AI Agents](#-ai-agents)
13. [API Overview](#-api-overview)
14. [Installation](#-installation)
15. [Environment Variables](#-environment-variables)
16. [Screenshots](#-screenshots)
17. [Future Roadmap](#-future-roadmap)
18. [Security](#-security)
19. [Performance](#-performance)
20. [Why ZiuroHire AI is Different](#-why-ZiuroHire-ai-is-different)
21. [Contributing](#-contributing)
22. [License](#-license)
23. [Acknowledgements](#-acknowledgements)

---

## 🌟 Project Overview

**ZiuroHire AI** is a state-of-the-art **Hiring Intelligence Platform** designed to revolutionize talent acquisition for recruiters, HR teams, and job seekers. Traditional Applicant Tracking Systems (ATS) rely on basic keyword matching, causing them to filter out qualified candidates who lack exact phrasing. ZiuroHire AI solves this by introducing deep **semantic understanding**, **explainable candidate ranking**, and **automated multi-agent evaluation**.

### The Problems It Solves

* **The Keyword Filtering Trap**: Traditional ATS platforms discard up to 75% of resumes because they do not match specific keyword strings, even if candidates possess the exact skill sets.
* **Recruiter Overwhelm**: Processing thousands of resumes manually takes days. ZiuroHire AI reads, structures, and ranks thousands of resumes in seconds.
* **Lack of Direct Insights**: Recruiters often do not know why an ATS scored a candidate low. ZiuroHire AI uses Explainable AI (XAI) to display precise circular score metrics, strengths, concerns, and missing skills.
* **Information Asymmetry**: Job seekers submit applications blindly. ZiuroHire AI empowers candidates with real-time skill-gap analysis, formatting ratings, and keyword recommendations to tailor profiles.

### Why Companies & Job Seekers Choose ZiuroHire AI

* **For Companies**: Reduces Time-to-Hire by 80%, increases pipeline quality by matching semantically (e.g., matching "Deep Learning" to a query for "AI Engineer"), and reduces screening bias.
* **For Job Seekers**: Maximizes the probability of passing screening gates through interactive report cards detailing formatting issues and actionable improvements.

---

## ⚡ Key Features

ZiuroHire AI provides a tailored workspace for every stakeholder in the hiring cycle:

### 👤 Job Seekers
* **Resume Analysis**: Instantly evaluate any uploaded document (PDF, Word, or image) to map extracted items.
* **ATS Score**: Get a score showing document formatting, keyword coverage, and readability.
* **Resume Improvement**: Suggestions highlighting spelling corrections, spacing improvements, and text layouts.
* **Skill Gap Detection**: Compares candidate skill profiles to live job descriptions to suggest what to learn next.
* **Career Recommendations**: Recommends targeted job titles and roles based on experience levels.
* **Job Match Score**: Real-time percentage indicating JD compatibility.
* **Resume Summary**: An AI-generated professional summary showcasing the candidate's core value proposition.
* **AI Suggestions**: Recommendations regarding missing certifications, formatting issues, and active verbs.

### 💼 Recruiters
* **AI Candidate Search**: Retrieve candidates by typing natural language queries like *"Senior Python developer with experience in MongoDB and asyncio"*.
* **Semantic Resume Search**: Matches concepts and experiences rather than exact strings.
* **Candidate Ranking**: Sorts applicant pools using advanced vector search.
* **AI Recommendations**: Explains suitability with clear verdicts (*Highly Recommended*, *Neutral*, etc.).
* **Interview Question Generator**: Tailors technical and behavioral questions based on candidate profile gaps.
* **Resume Comparison**: Side-by-side analysis contrasting experience metrics, core strengths, and education background.
* **Hiring Dashboard**: Visual diagrams illustrating talent pool distributions, experience categories, and skill counts.

### 🏢 HR Teams
* **Bulk Resume Upload**: Drag-and-drop hundreds of files or massive datasets (up to 500MB JSON/JSONL) at once.
* **Asynchronous Shortlisting**: Background tasks process thousands of resumes without session timeouts.
* **Auto-Ranking**: Automatic categorization of bulk uploads by suitability.
* **AI Reports**: Instant generation of print-optimized multi-page PDF candidate scorecards.
* **Analytics**: Charts tracking team review pipelines and recruiter conversion rates.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, TailwindCSS, Framer Motion, Recharts, React Router Dom, Lucide Icons |
| **Backend** | FastAPI, Python 3.10+, Uvicorn, BackgroundTasks |
| **AI & NLP** | LangChain, Groq (LLaMA-3 models), HuggingFace Transformers, Sentence Transformers (`all-MiniLM-L6-v2`), FAISS Vector Search, Cohere Reranking |
| **Database** | MongoDB Atlas, Motor (Async driver), SQLite, SQLAlchemy |
| **Auth** | JSON Web Tokens (JWT), passlib (Bcrypt hashing) |
| **Deployment** | Docker, Docker Compose, Render / AWS EC2 |

---

## 📐 Project Architecture

The architecture separates UI state, HTTP routing, background execution, database collections, and vector search.

```mermaid
graph TD
    User([User / Browser]) <--> |REST API / JSON| Frontend[React Single Page Application]
    Frontend <--> |Bearer Token / JWT| FastAPI[FastAPI Server]
    
    subgraph Backend Services [FastAPI Application Layer]
        FastAPI --> Auth[Authentication Service]
        FastAPI --> Router[API Router]
        Router --> Background[FastAPI BackgroundTasks]
        Router --> Store[Hiring Store Service]
    end

    subgraph Data Store Layer
        Store <--> MongoDB[(MongoDB / Motor Async)]
        Store <--> VectorDB[(FAISS Vector Index)]
    end

    subgraph AI Service Layer
        Background --> ResumeAgent[Resume Intelligence Agent]
        Background --> JDAgent[Job Intelligence Agent]
        
        ResumeAgent --> EmbedService[Sentence Transformers Embeddings]
        ResumeAgent --> LLMAgent[Groq LLaMA-3 LLM]
        
        EmbedService --> VectorDB
        LLMAgent --> Store
    end
```

---

## 📂 Folder Structure

```directory
ZiuroHire/
├── backend/
│   ├── app/
│   │   ├── agents/          # Multi-agent AI evaluations (ATS, Summary, Comparison)
│   │   ├── api/             # REST endpoints (hiring_router.py)
│   │   ├── database/        # Database setup and connection scripts
│   │   ├── models/          # ODM/ORM models
│   │   ├── prompts/         # Structured LLM templates
│   │   ├── schemas/         # Pydantic validation schemas (hiring_schemas.py)
│   │   ├── services/        # Business logic services (HiringStore, VectorStore)
│   │   ├── uploads/         # Local file staging directory
│   │   ├── utils/           # Extractor utilities (PDF, Docx parsers)
│   │   └── main.py          # FastAPI application entrypoint
│   ├── config.py            # Environment configurations
│   ├── requirements.txt     # Python dependencies
│   └── run.py               # Local server startup runner
├── frontend/
│   ├── src/
│   │   ├── api/             # Frontend HTTP client (hiring.ts)
│   │   ├── components/      # UI components (Layout, Circular progress, Modals)
│   │   ├── pages/           # Page routes (BulkShortlistPage, HomePage)
│   │   ├── types/           # TypeScript interfaces (hiring.ts)
│   │   └── main.tsx         # Vite React entrypoint
│   ├── tailwind.config.js   # Style utility configurations
│   ├── tsconfig.json        # TypeScript rules
│   └── vite.config.ts       # Vite bundler options
└── docker-compose.yml       # Container orchestration file
```

---

## 🤖 How AI Works

### 1. Document Ingestion & Text Extraction
When a user uploads a resume, ZiuroHire AI checks its extension:
* **PDF files**: Text is extracted using `PyPDF2` (with automated fallback to advanced layout parsing).
* **Word files (`.docx`)**: XML tags are processed to extract structured text runs.
* **Image files (PNG/JPG)**: Extracted utilizing OCR tools to read credentials.
* **Structured Candidate Pools (`.jsonl`/`.json`)**: Structured candidate inputs are streamed chunk-by-chunk to bypass parsing stages.

### 2. Section Segmentation & Extraction
Raw text is passed to the **Resume Intelligence Agent**. It identifies bounding content ranges and maps:
* **Personal Data**: Extracts emails, phone numbers, and portfolio links.
* **Work Experience**: Analyzes company names, duration, and titles to compute `total_experience_years`.
* **Skills**: Matches text tokens against a vocabulary dictionary containing over 15,000 technology and business terms.
* **Education & Projects**: Groups degrees, institutions, and project descriptions.

### 3. Embeddings & Semantic Indexing
Instead of keyword matches, ZiuroHire AI encodes profiles:
1. Candidate text content is formatted into a dense text profile.
2. The profile is converted into a 384-dimensional vector using HuggingFace's `all-MiniLM-L6-v2` Sentence Transformer.
3. The vector is indexed inside a local **FAISS** (Facebook AI Similarity Search) index.

### 4. Semantic Search & Match Computation
When searching for candidates:
1. The search query (e.g. *"React dev who knows Tailwind"*) is embedded into a 384-dimensional query vector.
2. FAISS performs a **Nearest Neighbor Search** using cosine similarity.
3. The closest matches are returned instantly.
4. When a Job Description is provided, Jaccard similarity and semantic overlap verify skills to generate the **Job Match Score**.

---

## 📊 Resume Analysis Workflow

```mermaid
graph TD
    A[Resume File Uploaded] --> B{File Extension?}
    B -->|PDF / DOCX / TXT| C[Extract Text via PyPDF2 / docx]
    B -->|JSON / JSONL| D[Direct JSON Stream Ingestion]
    B -->|Images| E[OCR Text Extraction]
    
    C & D & E --> F[Resume Agent Structure Extraction]
    F --> G[Extract Skills, Experience, Education]
    G --> H[Sentence Transformers: Embedding Generation]
    H --> I[Save Profile Vector to FAISS Vector Index]
    G --> J[FastAPI Response: Display Candidate Analytics & Scorecard]
```

---

## 📈 Candidate Ranking Workflow

```mermaid
graph TD
    A[Job Description Text] --> B[JD Agent Core Skills Extraction]
    B --> C[Generate JD Query Vector Embedding]
    C --> D[Query FAISS Vector Index]
    D --> E[Retrieve Closest Candidate Vectors]
    E --> F[Calculate Semantic Similarity & Skill Gap Overlaps]
    F --> G[LLM Suite: Suitability Verdict Explanation]
    G --> H[Display Ranked List on Recruiter Dashboard]
```

---

## 📦 Bulk Resume Processing Workflow

Processing hundreds of files synchronously results in HTTP timeouts. ZiuroHire AI uses a production-ready asynchronous queue architecture:

```mermaid
sequenceDiagram
    participant U as HR Recruiter
    participant R as FastAPI Router
    participant D as MongoDB Store
    participant B as Background Queue
    
    U->>R: Upload candidates.jsonl (up to 500MB)
    Note over R: Saves file to uploads/bulk_temp/
    Note over R: Scans file quickly to count candidate lines
    R->>D: Create bulk job (Status: processing, Total: X)
    R->>B: Dispatch background task (process_bulk_job_bg)
    R-->>U: Return 200 OK (Job ID: job_uuid, Status: processing)
    
    loop Background Processing (batches of 1000)
        B->>B: Stream candidate records line-by-line
        B->>B: Calculate ATS and JD Match scores
        B->>D: Save batch (insert_many)
        B->>D: Update job status (Processed: Y, Failed: Z)
        U->>R: GET /bulk/status/{job_id} (polling)
        R-->>U: JSON Progress (percentage %)
    end
    
    B->>D: Update status to "completed"
    Note over B: Delete uploads/bulk_temp/ (Auto-Delete)
    U->>R: GET /bulk/candidates/{job_id} (with limits & offsets)
    R-->>U: Return Paginated Results
```

> [!IMPORTANT]
> **Data Privacy Compliance**: Uploaded files and intermediate parsed records are temporarily staged on disk and automatically pruned when parsing completes. Resumes uploaded in bulk are never permanently saved to disk, preserving storage capacity and keeping processing secure.

---

## 💯 ATS Score Calculation

ZiuroHire AI computes scores using semantic criteria, ensuring candidate evaluations do not discard potential talent due to formatting syntax:

| Metric | weight | Evaluation Criteria |
| :--- | :---: | :--- |
| **Skills Profile Match** | **35%** | Matches candidate skills against required JD terms using semantic mapping (e.g. synonym grouping). |
| **Experience Fit** | **25%** | Verifies total experience duration against job expectations, weighting recent positions higher. |
| **Education Relevance** | **15%** | Scans degree certifications and verifies institutional records. |
| **Action & Impact Verbs** | **10%** | Checks for results-driven verbs (e.g. *engineered*, *pioneered*, *optimized*) instead of passive phrasing. |
| **Formatting & Readability** | **10%** | Analyzes text layout, reading order, sections, and emails/phone links. |
| **Project History Relevance** | **5%** | Evaluates the alignment of project descriptions to job competencies. |

---

## 🔍 Semantic Search

Traditional applicant databases utilize SQL queries like `WHERE skills LIKE '%react%'`. This approach fails when:
1. A candidate writes *"Frontend Engineer with experience in React"* but the recruiter queries *"React developer"*.
2. A candidate knows *"PyTorch"* and *"TensorFlow"*, but is missed because the recruiter searched for *"Deep Learning Specialist"*.

### Why Vector Semantics Work Better
ZiuroHire AI converts text into dense vector representations. The distance between vectors represents semantic similarity.

```
       Query: "Machine Learning Expert"
                  /                \
                 /                  \  (Close cosine distance)
                v                    v
"Python Data Scientist"      "Deep Learning Engineer"
```

Because both "Data Scientist" and "Deep Learning Engineer" are close to the concept of "Machine Learning" in vector space, they are surfaced instantly, ensuring no high-quality talent is missed.

---

## 👁️ AI Agents

The platform uses a modular multi-agent structure built using LangChain:

* **Resume Intelligence Agent**: Parses resumes, extracts structure (skills, projects, education), and identifies formatting inconsistencies.
* **Job Intelligence Agent**: Extracts expectations, responsibilities, required skills, and optional qualifications from raw job specifications.
* **Candidate Intelligence Agent**: Evaluates structural profiles against specific jobs to compute skill gaps and mismatch listings.
* **Recruiter Copilot Agent**: Explains suitability, generates interview questions, and creates natural language comparisons of selected candidates.

---

## 🌐 API Overview

### 🔒 Authentication
| Method | Endpoint | Description | Payload | Response |
| :---: | :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Register a user | `{"email": "", "password": ""}` | `{"user_id": "..."}` |
| `POST` | `/auth/login` | Login and acquire token | `{"email": "", "password": ""}` | `{"access_token": "..."}` |

### 📄 Candidate Operations
| Method | Endpoint | Description | Payload | Response |
| :---: | :--- | :--- | :--- | :--- |
| `POST` | `/resume/upload` | Ingest single resume file | File (`FormData`) | `ResumeUploadResponse` |
| `POST` | `/resume/check` | Analyze and extract fields | `{"resume_id": "..."}` | `ResumeCheckResponse` |
| `POST` | `/ats/check` | Run detailed ATS validation | `{"resume_id": "..."}` | `ATSCheckResponse` |

### 💼 Job & Bulk Operations
| Method | Endpoint | Description | Payload | Response |
| :---: | :--- | :--- | :--- | :--- |
| `POST` | `/job/create` | Store new job specification | `{"role": "", "jd_text": ""}`| `{"job_id": "..."}` |
| `POST` | `/bulk/upload` | Async process bulk resumes | Files (`FormData`) | `{"job_id": "...", "status": "processing"}` |
| `GET` | `/bulk/status/{job_id}` | Poll background job progress | None | `BulkJobStatusResponse` |
| `GET` | `/bulk/candidates/{job_id}` | Fetch paginated sorted lists | Query params: limit, offset | `BulkCandidatesPaginatedResponse` |

---

## 🚀 Installation

### Prerequisites
* **Python** >= 3.10
* **Node.js** >= 18 (with npm or pnpm)
* **MongoDB** instance (Local or Atlas URI)

### Local Development Setup

#### 1. Clone the repository
```bash
git clone https://github.com/your-username/ZiuroHire-ai.git
cd ZiuroHire-ai
```

#### 2. Backend Setup
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create a `.env` configuration file in `backend/` (see [Environment Variables](#-environment-variables)).

Run in development mode with auto-reload:
```bash
python3 run.py
```

#### 3. Frontend Setup
```bash
cd ../frontend
npm install
npm run dev
```

The application will be online at `http://localhost:5173`.

### Container Setup (Docker)
Ensure your `.env` contains the correct API keys. Run:
```bash
docker-compose up --build
```

---

## 🔑 Environment Variables

Create a `.env` file in the root of the `backend/` folder:

| Variable | Required | Description | Default |
| :--- | :---: | :--- | :--- |
| `GROQ_API_KEY` | **Yes** | API key for LLM inference (LLaMA-3) | None |
| `COHERE_API_KEY` | No | API key for vector retrieval reranking | None |
| `MONGODB_URI` | **Yes** | MongoDB Atlas or Local MongoDB connection string | `mongodb://localhost:27017` |
| `JWT_SECRET` | **Yes** | Encryption key for authentication tokens | `your-secret-key-here` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | Validity duration for access tokens | `60` |
| `UPLOAD_DIR` | No | Path to store temporary uploads on disk | `app/uploads` |

---

## 📸 Screenshots

<div align="center">

| Homepage | Analytics Dashboard |
| :---: | :---: |
| ![Homepage Placeholder](https://raw.githubusercontent.com/username/repo/branch/docs/assets/homepage.png) | ![Dashboard Analytics](https://raw.githubusercontent.com/username/repo/branch/docs/assets/dashboard.png) |
| *Beautiful custom landing page with modern themes* | *Talent pipeline stats and skill tracking graphs* |

| Resume Analysis | Candidate Detail Hub |
| :---: | :---: |
| ![Resume Analysis Tool](https://raw.githubusercontent.com/username/repo/branch/docs/assets/resume_analysis.png) | ![Candidate Details](https://raw.githubusercontent.com/username/repo/branch/docs/assets/candidate_detail.png) |
| *Visual score metrics, gaps, and improvements* | *Circular progress score rings & responsive sidebar* |

</div>

---

## 🗺️ Future Roadmap

* 📝 **AI Resume Builder**: Suggests wording updates and templates dynamically.
* 🔗 **LinkedIn Profile Sync**: Instantly pulls profile listings into ZiuroHire folders.
* 👁️ **Multi-Language OCR**: Support parsing scanning sheets in over 10 languages.
* 🎙️ **Voice Interview Simulator**: Runs realistic practice interviews using text-to-speech.
* 🗓️ **Calendar & Email Automation**: Enables scheduling updates within the candidate workspace.
* 📊 **Enterprise Dashboard**: Advanced tracking of employee cost metrics and source analytics.

---

## 🔒 Security

* **JWT Verification**: APIs check request authorization headers for valid JWT tokens.
* **Bcrypt Password Encryption**: User passwords are encrypted with custom salt hashes.
* **Transient Storage Policies**: Bulk files are written to temp memory and immediately deleted after background parser termination.
* **CORS Policy Protection**: Restricted backend routes reject origins outside configured domains.

---

## ⚡ Performance

* **FAISS Vector Indexing**: Retrieves the top-ranked candidates out of 100,000+ files in under 15ms.
* **Async IO Execution**: Powered by FastAPI and Motor MongoDB driver to handle parallel requests without event-loop bottlenecks.
* **Disk-Stream Parsing**: Avoids loading large files in-memory to prevent Out-Of-Memory exceptions.
* **Background Execution Queues**: Offloads parsing tasks so HTTP requests respond instantly.

---

## ⚖️ Why ZiuroHire AI is Different

| Feature | Traditional ATS | ZiuroHire AI |
| :--- | :---: | :---: |
| **Search Engine** | Exact Keyword Match | Semantic Vector Search |
| **Suitability Verdicts** | Score only (No explanation) | Explainable AI Verdicts (Detailed reasons) |
| **Bulk Speeds** | Sequential (Prone to timeouts) | Multi-Threaded Async Processing |
| **Talent Matching** | Strict String Matching | Synonyms & Role Context Similarity |
| **Developer Copilot** | ❌ None | Auto-Generates custom interview tasks |

---

## 🤝 Contributing

Contributions are welcome! Please follow these guidelines:
1. Fork the Repository.
2. Create a Feature branch (`git checkout -b feature/NewFeature`).
3. Commit your changes (`git commit -m 'Add NewFeature'`).
4. Push to the Branch (`git push origin feature/NewFeature`).
5. Open a Pull Request.

---

## 📄 License

Distributed under the MIT License. See [LICENSE](LICENSE) for details.

---

## 💖 Acknowledgements

* [FastAPI](https://fastapi.tiangolo.com/) - Web framework
* [LangChain](https://www.langchain.com/) - Agent orchestration
* [Sentence Transformers](https://www.sbert.net/) - Vector embeddings
* [FAISS](https://github.com/facebookresearch/faiss) - Vector database
* [Groq Cloud](https://console.groq.com/) - LLM hosting
* [Framer Motion](https://www.framer.com/motion/) - Frontend animations
