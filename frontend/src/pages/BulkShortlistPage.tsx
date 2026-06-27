import { apiBulkUpload, apiGetBulkStatus, apiGetBulkCandidates, apiDownloadBulkCandidatesExcel, apiGetBulkJobs, apiBulkRerank } from "@/api/hiring";
import { Layout } from "@/components/Layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import type {
  BulkCandidateResult,
  BulkUploadResponse,
  BulkUploadAsyncResponse,
  BulkJobStatusResponse,
  BulkCandidatesPaginatedResponse,
} from "@/types/hiring";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Layers,
  Lock,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type PageState = "idle" | "uploading" | "processing" | "success" | "error";
type SortField = "ats_score" | "match_score" | "name" | "total_experience_years";
type SortDir = "asc" | "desc";

const getScoreStrokeColor = (s: number) => s >= 80 ? "stroke-emerald-500" : s >= 60 ? "stroke-amber-500" : "stroke-destructive";

const CircularScore = ({ score, label, colorClass, strokeColor }: { score: number; label: string; colorClass: string; strokeColor: string }) => {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  return (
    <div className="flex items-center gap-3 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800/80 px-4 py-2.5 rounded-2xl shadow-inner shrink-0">
      <div className="relative h-12 w-12 flex items-center justify-center">
        <svg className="h-full w-full -rotate-90">
          <circle
            cx="24"
            cy="24"
            r={radius}
            className="stroke-zinc-200 dark:stroke-zinc-800"
            strokeWidth="3.5"
            fill="transparent"
          />
          <circle
            cx="24"
            cy="24"
            r={radius}
            className={strokeColor}
            strokeWidth="3.5"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        <span className={`absolute text-xs font-black tracking-tighter ${colorClass}`}>
          {Math.round(score)}
        </span>
      </div>
      <div className="text-left shrink-0">
        <div className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{label}</div>
        <div className="text-[11px] text-foreground/80 font-bold mt-0.5">Rating</div>
      </div>
    </div>
  );
};
const DEFAULT_DEMO_JD = `Job Description: Senior AI Engineer — Founding Team
Company: Redrob AI (Series A AI-native talent intelligence platform)
Location: Pune/Noida, India (Hybrid) | Open to relocation candidates from Tier-1 Indian cities
Employment Type: Full-time
Experience Required: 5–9 years

What we need:
- Deep technical depth in modern ML systems — embeddings, retrieval, ranking, LLMs, fine-tuning.
- Scrappy product-engineering attitude — willing to ship a working ranker in a week.
- Production experience with embeddings-based retrieval systems (sentence-transformers, BGE, E5) and vector databases (FAISS, Pinecone, Qdrant).
- Strong Python developer with hands-on experience designing evaluation frameworks (NDCG, MAP, MRR).
- We prefer candidates with product company experience (Razorpay, Paytm, Dream11, Meesho) over pure research/academic backgrounds or consulting companies.
- Notices under 30 days are preferred.`;

export default function BulkShortlistPage() {
  const [state, setState] = useState<PageState>("idle");
  const [dragOver, setDragOver] = useState(false);
  const [jdText, setJdText] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [progress, setProgress] = useState(0);
  const [expandedRow, setExpandedRow] = useState<number | null>(null);
  const [shortlisted, setShortlisted] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<SortField>("ats_score");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [maxCandidatesMode, setMaxCandidatesMode] = useState<"all" | "custom">("all");
  const [customLimit, setCustomLimit] = useState<number>(500);

  // Excel Export Dialog states
  const [exportExcelDialogOpen, setExportExcelDialogOpen] = useState(false);
  const [excelLimitMode, setExcelLimitMode] = useState<"all" | "top100" | "custom">("all");
  const [excelCustomLimit, setExcelCustomLimit] = useState<number>(100);

  // New async/polling states
  const [jobId, setJobId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(0);
  const [totalCandidates, setTotalCandidates] = useState<number>(0);
  const [limit] = useState<number>(20);
  const [candidates, setCandidates] = useState<BulkCandidateResult[]>([]);
  const [jobStatus, setJobStatus] = useState<BulkJobStatusResponse | null>(null);
  const [pollingActive, setPollingActive] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [activeDetailIndex, setActiveDetailIndex] = useState(0);

  // States for past job/filter re-ranking mode
  const [sourceMode, setSourceMode] = useState<"upload" | "past">("upload");
  const [pastJobs, setPastJobs] = useState<BulkJobStatusResponse[]>([]);
  const [selectedPastJobId, setSelectedPastJobId] = useState<string>("");
  const [loadingPastJobs, setLoadingPastJobs] = useState<boolean>(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);

  const getCandidateKey = useCallback((c: BulkCandidateResult) => {
    return `${c.name}-${c.email || "noemail"}-${c.filename}`;
  }, []);

  const fetchPage = useCallback(async (page: number, sField: SortField, sDir: SortDir) => {
    if (!jobId) return;
    try {
      const res = await apiGetBulkCandidates(jobId, limit, page * limit, sField, sDir);
      setCandidates(res.candidates);
      setTotalCandidates(res.total);
      setCurrentPage(page);
    } catch (err: any) {
      toast.error("Failed to load candidates page");
    }
  }, [jobId, limit]);

  // Polling Effect
  useEffect(() => {
    if (!pollingActive || !jobId) return;

    const timer = setInterval(async () => {
      try {
        const status = await apiGetBulkStatus(jobId);
        setJobStatus(status);

        if (status.total_uploaded > 0) {
          const processed = status.total_processed + status.total_failed;
          const pct = Math.min(99, (processed / status.total_uploaded) * 100);
          setProgress(pct);
        }

        if (status.status === "completed") {
          setPollingActive(false);
          setProgress(100);
          setState("success");
          toast.success(`Processed ${status.total_processed} candidates successfully!`);
          await fetchPage(0, sortField, sortDir);
        } else if (status.status === "failed") {
          setPollingActive(false);
          setState("error");
          setErrorMsg(status.error || "Background processing failed");
        }
      } catch (err: any) {
        console.error("Status polling error:", err);
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [pollingActive, jobId, sortField, sortDir, fetchPage]);

  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const allowed = ["pdf", "docx", "doc", "xlsx", "xls", "csv", "tsv", "json", "jsonl", "txt", "text", "md", "markdown", "html", "htm", "xml", "yaml", "yml", "png", "jpg", "jpeg", "webp", "bmp", "gif", "tiff"];
    const arr = Array.from(newFiles).filter(f => {
      const ext = f.name.split(".").pop()?.toLowerCase();
      return ext && allowed.includes(ext);
    });
    if (arr.length === 0) { toast.error("Unsupported file type. Please upload a PDF, Word, Excel, CSV, JSON, TXT, or Image file."); return; }
    setSelectedFiles(prev => {
      const combined = [...prev, ...arr];
      if (combined.length > 100) { toast.error("Maximum 100 files."); return prev; }
      return combined;
    });
  }, []);

  const removeFile = (idx: number) => setSelectedFiles(prev => prev.filter((_, i) => i !== idx));

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    addFiles(e.dataTransfer.files);
  }, [addFiles]);

  const handleProcess = useCallback(async () => {
    if (selectedFiles.length === 0) { toast.error("Please add at least one file."); return; }
    setState("uploading"); setProgress(0); setErrorMsg("");
    try {
      const maxCandidatesValue = maxCandidatesMode === "all" ? "all" : customLimit.toString();
      const res = await apiBulkUpload(selectedFiles, jdText || undefined, maxCandidatesValue);
      setJobId(res.job_id);
      setJobStatus({
        job_id: res.job_id,
        status: res.status,
        total_uploaded: res.total_uploaded,
        total_processed: 0,
        total_failed: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      setState("processing");
      setPollingActive(true);
    } catch (err: unknown) {
      setState("error");
      const msg = err instanceof Error ? err.message : "Bulk processing failed";
      setErrorMsg(msg); toast.error(msg);
    }
  }, [selectedFiles, jdText, maxCandidatesMode, customLimit]);

  const reset = () => {
    setState("idle"); setProgress(0); setErrorMsg("");
    setSelectedFiles([]); setShortlisted(new Set()); setExpandedRow(null);
    setJobId(null); setJobStatus(null); setCandidates([]); setCurrentPage(0); setTotalCandidates(0);
    // Remove jobId query param from URL hash/search
    const newHash = window.location.hash.split("?")[0];
    window.history.replaceState(null, "", window.location.pathname + newHash);
    setSelectedPastJobId("");
  };

  // Fetch past bulk jobs list when mode transitions to 'past'
  useEffect(() => {
    if (sourceMode === "past") {
      if (isDemoMode) {
        return;
      }
      setLoadingPastJobs(true);
      apiGetBulkJobs()
        .then((jobs) => {
          const completedJobs = jobs.filter(j => j.status === "completed");
          completedJobs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          
          const defaultPoolJob = {
            job_id: "default-candidates-pool",
            title: "Default Candidate Pool (candidates.jsonl)",
            status: "completed",
            total_uploaded: 5000,
            total_processed: 5000,
            total_failed: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          
          const demoFolderJob = {
            job_id: "demo-data-pool",
            title: "Demo Data Folder (candidates.jsonl)",
            status: "completed",
            total_uploaded: 10000,
            total_processed: 10000,
            total_failed: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };

          const demoFolderAllJob = {
            job_id: "demo-data-pool-all",
            title: "Demo Data Folder (candidates.jsonl)",
            status: "completed",
            total_uploaded: 100000,
            total_processed: 100000,
            total_failed: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          
          const combinedJobs = [defaultPoolJob, demoFolderJob, demoFolderAllJob, ...completedJobs];
          setPastJobs(combinedJobs);
          setSelectedPastJobId("default-candidates-pool");
        })
        .catch((err) => {
          console.error("Failed to load past jobs:", err);
          const defaultPoolJob = {
            job_id: "default-candidates-pool",
            title: "Default Candidate Pool (candidates.jsonl)",
            status: "completed",
            total_uploaded: 5000,
            total_processed: 5000,
            total_failed: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          const demoFolderJob = {
            job_id: "demo-data-pool",
            title: "Demo Data Folder (candidates.jsonl)",
            status: "completed",
            total_uploaded: 10000,
            total_processed: 10000,
            total_failed: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          const demoFolderAllJob = {
            job_id: "demo-data-pool-all",
            title: "Demo Data Folder (candidates.jsonl)",
            status: "completed",
            total_uploaded: 100000,
            total_processed: 100000,
            total_failed: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          setPastJobs([defaultPoolJob, demoFolderJob, demoFolderAllJob]);
          setSelectedPastJobId("default-candidates-pool");
          
          const token = localStorage.getItem("token");
          if (token) {
            toast.error("Failed to load past shortlist runs");
          }
        })
        .finally(() => {
          setLoadingPastJobs(false);
        });
    }
  }, [sourceMode]);

  // Handle re-ranking of past job pool
  const handleRerankPast = useCallback(async () => {
    if (!selectedPastJobId) { toast.error("Please select a past shortlist run."); return; }
    if (!jdText.trim()) { toast.error("Please enter a job description to filter."); return; }
    setState("processing"); setProgress(0); setErrorMsg("");
    try {
      const res = await apiBulkRerank(selectedPastJobId, jdText);
      setJobId(res.job_id);
      setJobStatus({
        job_id: res.job_id,
        status: res.status,
        total_uploaded: res.total_uploaded,
        total_processed: 0,
        total_failed: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      setState("processing");
      setPollingActive(true);
    } catch (err: unknown) {
      setState("error");
      const msg = err instanceof Error ? err.message : "Re-ranking failed";
      setErrorMsg(msg); toast.error(msg);
    }
  }, [selectedPastJobId, jdText]);

  // Load jobId from URL query parameters on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.split("?")[1] || window.location.search);
    const urlJobId = params.get("jobId");
    const isDemo = params.get("demo") === "true";
    if (isDemo) {
      setIsDemoMode(true);
      setSourceMode("past");
      setSelectedPastJobId("default-candidates-pool");
      setJdText(DEFAULT_DEMO_JD);
      setPastJobs([
        {
          job_id: "default-candidates-pool",
          title: "Default Candidate Pool (candidates.jsonl)",
          status: "completed",
          total_uploaded: 5000,
          total_processed: 5000,
          total_failed: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          job_id: "demo-data-pool",
          title: "Demo Data Folder (candidates.jsonl)",
          status: "completed",
          total_uploaded: 10000,
          total_processed: 10000,
          total_failed: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          job_id: "demo-data-pool-all",
          title: "Demo Data Folder (candidates.jsonl)",
          status: "completed",
          total_uploaded: 100000,
          total_processed: 100000,
          total_failed: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ]);
    } else if (urlJobId) {
      setJobId(urlJobId);
    }
  }, []);

  // Fetch initial status and data when jobId is set
  useEffect(() => {
    if (!jobId) return;

    setState("processing");
    setProgress(0);
    apiGetBulkStatus(jobId)
      .then((status) => {
        setJobStatus(status);
        if (status.status === "completed") {
          setState("success");
          setProgress(100);
          setPollingActive(false);
          fetchPage(0, sortField, sortDir);
        } else if (status.status === "failed") {
          setState("error");
          setErrorMsg(status.error || "Background processing failed");
          setPollingActive(false);
        } else {
          setState("processing");
          setPollingActive(true);
        }
      })
      .catch((err: any) => {
        console.error("Failed to fetch initial status:", err);
        toast.error("Failed to fetch job status");
        setState("error");
        setErrorMsg(err.message || "Failed to fetch job status");
      });
  }, [jobId, fetchPage, sortField, sortDir]);

  const handlePrintCandidate = (candidate: BulkCandidateResult) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("Popup blocker prevented opening the print window.");
      return;
    }

    const html = `
      <html>
        <head>
          <title>Report Card - ${candidate.name}</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @media print {
              body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              .no-print {
                display: none;
              }
            }
            body {
              font-family: system-ui, -apple-system, sans-serif;
              background-color: #fff;
              color: #000;
            }
          </style>
        </head>
        <body class="p-8 max-w-4xl mx-auto">
          <div class="flex items-center justify-between border-b-2 border-violet-600 pb-4 mb-6">
            <div>
              <h1 class="text-3xl font-extrabold text-gray-900">${candidate.name}</h1>
              <p class="text-sm text-gray-500 mt-1">${candidate.email || "No email provided"} | ${candidate.filename}</p>
            </div>
            <div class="text-right">
              <span class="text-xs uppercase tracking-wider text-gray-400">ZiuroHire AI Scorecard</span>
              <div class="text-xl font-bold text-violet-600">Candidate Report Card</div>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-6 mb-6">
            <div class="border border-gray-200 rounded-xl p-4 bg-gray-50 text-center">
              <div class="text-sm text-gray-500 font-medium">ATS Score</div>
              <div class="text-4xl font-extrabold text-emerald-600 mt-2">${Math.round(candidate.ats_score)}/100</div>
            </div>
            <div class="border border-gray-200 rounded-xl p-4 bg-gray-50 text-center">
              <div class="text-sm text-gray-500 font-medium">Match Percentage</div>
              <div class="text-4xl font-extrabold text-blue-600 mt-2">${candidate.match_score > 0 ? Math.round(candidate.match_score) + "%" : "N/A"}</div>
            </div>
            <div class="border border-gray-200 rounded-xl p-4 bg-gray-50 text-center">
              <div class="text-sm text-gray-500 font-medium">Verdict</div>
              <div class="text-xl font-extrabold text-violet-600 mt-3">${candidate.recommendation || "Reviewed"}</div>
            </div>
          </div>

          <div class="mb-6">
            <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1">Professional Summary</h2>
            <p class="text-sm text-gray-700 leading-relaxed">${candidate.summary || "No summary available."}</p>
          </div>

          <div class="grid grid-cols-2 gap-6 mb-6">
            <div>
              <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1 text-emerald-600">Key Strengths</h2>
              <ul class="space-y-1.5">
                ${candidate.strengths && candidate.strengths.length > 0
        ? candidate.strengths.map(s => `<li class="text-sm text-gray-700 flex items-start"><span class="text-emerald-500 mr-2">✓</span><span>${s}</span></li>`).join("")
        : '<li class="text-sm text-gray-400 italic">No key strengths extracted.</li>'
      }
              </ul>
            </div>
            <div>
              <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1 text-red-600">Areas of Concern</h2>
              <ul class="space-y-1.5">
                ${candidate.weaknesses && candidate.weaknesses.length > 0
        ? candidate.weaknesses.map(w => `<li class="text-sm text-gray-700 flex items-start"><span class="text-red-500 mr-2">✗</span><span>${w}</span></li>`).join("")
        : '<li class="text-sm text-gray-400 italic">No concerns highlighted.</li>'
      }
              </ul>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-6 mb-6">
            <div>
              <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1">Skills Profile</h2>
              <div class="flex flex-wrap gap-1.5 mt-2">
                ${candidate.skills && candidate.skills.length > 0
        ? candidate.skills.map(s => `<span class="bg-emerald-50 text-emerald-700 border border-emerald-100 text-xs px-2.5 py-1 rounded-md font-medium">${s}</span>`).join("")
        : '<span class="text-sm text-gray-400 italic">No skills listed.</span>'
      }
              </div>
            </div>
            <div>
              <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1">Missing Skills</h2>
              <div class="flex flex-wrap gap-1.5 mt-2">
                ${candidate.missing_skills && candidate.missing_skills.length > 0
        ? candidate.missing_skills.map(s => `<span class="bg-amber-50 text-amber-700 border border-amber-100 text-xs px-2.5 py-1 rounded-md font-medium">${s}</span>`).join("")
        : '<span class="text-sm text-gray-400 italic">No missing skills detected.</span>'
      }
              </div>
            </div>
          </div>

          <div class="mb-6">
            <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1">Education & Experience</h2>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <span class="text-xs uppercase text-gray-400 block">Education</span>
                <span class="text-sm font-semibold text-gray-800">${candidate.education || "N/A"}</span>
              </div>
              <div>
                <span class="text-xs uppercase text-gray-400 block">Total Experience</span>
                <span class="text-sm font-semibold text-gray-800">${candidate.total_experience_years != null ? candidate.total_experience_years + ' Years' : 'N/A'}</span>
              </div>
            </div>
          </div>

          <div class="mt-12 text-center text-xs text-gray-400 border-t border-gray-100 pt-4 no-print flex justify-between items-center">
            <span>Generated by ZiuroHire AI Hiring Intelligence</span>
            <button onclick="window.print()" class="bg-violet-600 hover:bg-violet-700 text-white font-bold py-1.5 px-4 rounded shadow-sm text-xs">Print / Save as PDF</button>
          </div>

          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 500);
            }
          </script>
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handlePrintAllCandidates = async () => {
    if (!jobId || totalCandidates === 0) return;
    const loadingToast = toast.loading("Preparing PDF for all candidates...");
    try {
      const res = await apiGetBulkCandidates(jobId, totalCandidates, 0, sortField, sortDir);
      toast.dismiss(loadingToast);

      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        toast.error("Popup blocker prevented opening the print window.");
        return;
      }

      const candidatesHtml = res.candidates.map((candidate, idx) => `
        <div class="candidate-page min-h-screen flex flex-col justify-between py-8 px-4 \${idx > 0 ? 'page-break-before' : ''}">
          <div>
            <div class="flex items-center justify-between border-b-2 border-violet-600 pb-4 mb-6">
              <div>
                <h1 class="text-3xl font-extrabold text-gray-900">\${candidate.name}</h1>
                <p class="text-sm text-gray-500 mt-1">\${candidate.email || "No email provided"} | \${candidate.filename}</p>
              </div>
              <div class="text-right">
                <span class="text-xs uppercase tracking-wider text-gray-400">ZiuroHire AI Scorecard</span>
                <div class="text-xl font-bold text-violet-600">Candidate Report Card</div>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-6 mb-6">
              <div class="border border-gray-200 rounded-xl p-4 bg-gray-50 text-center">
                <div class="text-sm text-gray-500 font-medium">ATS Score</div>
                <div class="text-4xl font-extrabold text-emerald-600 mt-2">\${Math.round(candidate.ats_score)}/100</div>
              </div>
              <div class="border border-gray-200 rounded-xl p-4 bg-gray-50 text-center">
                <div class="text-sm text-gray-500 font-medium">Match Percentage</div>
                <div class="text-4xl font-extrabold text-blue-600 mt-2">\${candidate.match_score > 0 ? Math.round(candidate.match_score) + "%" : "N/A"}</div>
              </div>
              <div class="border border-gray-200 rounded-xl p-4 bg-gray-50 text-center">
                <div class="text-sm text-gray-500 font-medium">Verdict</div>
                <div class="text-xl font-extrabold text-violet-600 mt-3">\${candidate.recommendation || "Reviewed"}</div>
              </div>
            </div>

            <div class="mb-6">
              <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1">Professional Summary</h2>
              <p class="text-sm text-gray-700 leading-relaxed">\${candidate.summary || "No summary available."}</p>
            </div>

            <div class="grid grid-cols-2 gap-6 mb-6">
              <div>
                <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1 text-emerald-600">Key Strengths</h2>
                <ul class="space-y-1.5">
                  \${candidate.strengths && candidate.strengths.length > 0
                    ? candidate.strengths.map(s => \`<li class="text-sm text-gray-700 flex items-start"><span class="text-emerald-500 mr-2">✓</span><span>\${s}</span></li>\`).join("")
                    : '<li class="text-sm text-gray-400 italic">No key strengths extracted.</li>'
                  }
                </ul>
              </div>
              <div>
                <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1 text-red-600">Areas of Concern</h2>
                <ul class="space-y-1.5">
                  \${candidate.weaknesses && candidate.weaknesses.length > 0
                    ? candidate.weaknesses.map(w => \`<li class="text-sm text-gray-700 flex items-start"><span class="text-red-500 mr-2">✗</span><span>\${w}</span></li>\`).join("")
                    : '<li class="text-sm text-gray-400 italic">No concerns highlighted.</li>'
                  }
                </ul>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-6 mb-6">
              <div>
                <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1">Skills Profile</h2>
                <div class="flex flex-wrap gap-1.5 mt-2">
                  \${candidate.skills && candidate.skills.length > 0
                    ? candidate.skills.map(s => \`<span class="bg-emerald-50 text-emerald-700 border border-emerald-100 text-xs px-2.5 py-1 rounded-md font-medium">\${s}</span>\`).join("")
                    : '<span class="text-sm text-gray-400 italic">No skills listed.</span>'
                  }
                </div>
              </div>
              <div>
                <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1">Missing Skills</h2>
                <div class="flex flex-wrap gap-1.5 mt-2">
                  \${candidate.missing_skills && candidate.missing_skills.length > 0
                    ? candidate.missing_skills.map(s => \`<span class="bg-amber-50 text-amber-700 border border-amber-100 text-xs px-2.5 py-1 rounded-md font-medium">\${s}</span>\`).join("")
                    : '<span class="text-sm text-gray-400 italic">No missing skills detected.</span>'
                  }
                </div>
              </div>
            </div>

            <div class="mb-6">
              <h2 class="text-lg font-bold text-gray-900 mb-2 border-b border-gray-100 pb-1">Education & Experience</h2>
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <span class="text-xs uppercase text-gray-400 block">Education</span>
                  <span class="text-sm font-semibold text-gray-800">\${candidate.education || "N/A"}</span>
                </div>
                <div>
                  <span class="text-xs uppercase text-gray-400 block">Total Experience</span>
                  <span class="text-sm font-semibold text-gray-800">\${candidate.total_experience_years != null ? candidate.total_experience_years + ' Years' : 'N/A'}</span>
                </div>
              </div>
            </div>
          </div>
          
          <div class="text-center text-xs text-gray-400 border-t border-gray-100 pt-4 flex justify-between items-center mt-auto">
            <span>Generated by ZiuroHire AI Hiring Intelligence</span>
            <span>Candidate \${idx + 1} of \${res.candidates.length}</span>
          </div>
        </div>
      `).join("");

      const html = `
        <html>
          <head>
            <title>Bulk Scorecard Report - ${totalCandidates} Candidates</title>
            <script src="https://cdn.tailwindcss.com"></script>
            <style>
              @media print {
                body {
                  -webkit-print-color-adjust: exact;
                  print-color-adjust: exact;
                  background-color: #fff;
                }
                .page-break-before {
                  page-break-before: always;
                }
                .no-print {
                  display: none;
                }
              }
              body {
                font-family: system-ui, -apple-system, sans-serif;
                background-color: #f9fafb;
                color: #000;
              }
            </style>
          </head>
          <body class="max-w-4xl mx-auto p-4 md:p-8">
            <div class="no-print bg-violet-600 text-white p-4 rounded-xl shadow-lg mb-8 flex justify-between items-center">
              <div>
                <h2 class="font-bold text-lg">Bulk Candidate Report Cards ready!</h2>
                <p class="text-xs text-violet-100">Click the print/save button to download them as a multi-page PDF.</p>
              </div>
              <button onclick="window.print()" class="bg-white text-violet-700 hover:bg-violet-50 font-bold py-2 px-6 rounded-lg text-sm transition-all shadow-sm">
                Save as PDF / Print
              </button>
            </div>

            ${candidatesHtml}

            <script>
              window.onload = function() {
                setTimeout(function() {
                  window.print();
                }, 600);
              }
            </script>
          </body>
        </html>
      `;

      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      toast.success("PDF generation prepared!");
    } catch (err) {
      toast.dismiss(loadingToast);
      toast.error("Failed to fetch candidates for multi-candidate PDF card.");
    }
  };

  const toggleShortlist = (key: string) => setShortlisted(prev => {
    const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next;
  });

  const handleSort = async (field: SortField) => {
    let nextDir: SortDir = "desc";
    if (sortField === field) {
      nextDir = sortDir === "asc" ? "desc" : "asc";
    } else {
      setSortField(field);
    }
    setSortDir(nextDir);
    await fetchPage(0, field, nextDir);
  };

  const sortedCandidates = candidates;

  const getScoreColor = (s: number) => s >= 80 ? "text-emerald-500" : s >= 60 ? "text-amber-500" : "text-destructive";

  const handleDownloadReport = async () => {
    if (!jobId || totalCandidates === 0) return;
    const loadingToast = toast.loading("Preparing report...");
    try {
      const res = await apiGetBulkCandidates(jobId, totalCandidates, 0, sortField, sortDir);
      toast.dismiss(loadingToast);

      const lines = [
        "═══ ZiuroHire AI BULK SHORTLIST REPORT ═══", "",
        `Total Uploaded: ${jobStatus?.total_uploaded || totalCandidates}`,
        `Processed: ${jobStatus?.total_processed || totalCandidates}`,
        `Failed: ${jobStatus?.total_failed || 0}`, "",
        "─── RANKINGS ───", "",
      ];
      res.candidates.forEach((c, i) => {
        lines.push(`#${i + 1} ${c.name} | ATS: ${Math.round(c.ats_score)} | Match: ${Math.round(c.match_score)}% | Exp: ${c.total_experience_years ?? "N/A"}y | ${c.recommendation || "N/A"}`);
        if (c.skills.length) lines.push(`   Skills: ${c.skills.join(", ")}`);
        lines.push("");
      });
      const blob = new Blob([lines.join("\n")], { type: "text/plain" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
      a.download = `bulk-shortlist-report-${new Date().toISOString().slice(0, 10)}.txt`;
      a.click(); URL.revokeObjectURL(a.href);
      toast.success("Report downloaded!");
    } catch (err) {
      toast.dismiss(loadingToast);
      toast.error("Failed to load candidates for report download.");
    }
  };

  const handleDownloadReportExcel = async (exportLimit?: number) => {
    if (!jobId) return;
    const loadingToast = toast.loading("Generating Excel report...");
    try {
      const blob = await apiDownloadBulkCandidatesExcel(jobId, exportLimit);
      toast.dismiss(loadingToast);
      
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      const limitStr = exportLimit ? `-top-${exportLimit}` : "";
      a.download = `bulk-shortlist-report${limitStr}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success("Excel report downloaded!");
      setExportExcelDialogOpen(false);
    } catch (err: any) {
      toast.dismiss(loadingToast);
      toast.error(err.detail || err.message || "Failed to download Excel report.");
    }
  };

  const result: BulkUploadResponse | null = jobStatus ? {
    message: jobStatus.status === "completed" ? "Bulk processing complete" : "Processing...",
    total_uploaded: jobStatus.total_uploaded,
    total_processed: jobStatus.total_processed,
    total_failed: jobStatus.total_failed,
    candidates: candidates
  } : null;

  const SortIcon = ({ field }: { field: SortField }) => (
    sortField === field
      ? sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
      : <ArrowUpDown className="h-3 w-3 opacity-30" />
  );

  return (
    <Layout>
      <div className="max-w-5xl mx-auto space-y-6 p-2">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-3 mb-1">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-violet-500/5 border border-violet-500/20 flex items-center justify-center">
              <Layers className="h-5 w-5 text-violet-500" />
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display tracking-tight">Bulk Resume Shortlisting</h1>
              <p className="text-sm text-muted-foreground">Upload multiple resumes and instantly get an AI-powered ranked shortlist</p>
            </div>
          </div>
        </motion.div>

        {/* Security Notice / Demo Notice */}
        {isDemoMode ? (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-violet-500/10 border border-violet-500/20 text-sm text-violet-300 shadow-md shadow-violet-500/5">
            <Sparkles className="h-5 w-5 text-violet-400 shrink-0 mt-0.5 animate-pulse" />
            <div className="space-y-1 text-left">
              <h4 className="font-bold text-foreground">Interactive Demo Mode Active</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                You are trying the demo with the full **100,000 candidate dataset** (`candidates.jsonl`). 
                We have pre-loaded the candidate pool in the database and pre-filled the **Redrob Senior AI Engineer** Job Description. 
                Feel free to edit the JD below, then click **Filter and Re-Rank Pool** to run the matching engine and view the ranked candidates.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/15 text-xs text-emerald-600 dark:text-emerald-400">
            <Shield className="h-3.5 w-3.5 shrink-0" />
            <span>Your uploaded resumes are processed securely in temporary memory and are automatically deleted after your session.</span>
          </div>
        )}

        {state === "idle" && !isDemoMode && (
          <div className="flex bg-card/40 border border-border/10 rounded-xl p-1 select-none shadow-sm max-w-md">
            <button
              type="button"
              onClick={() => setSourceMode("upload")}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all duration-200 flex items-center justify-center gap-1.5 ${
                sourceMode === "upload"
                  ? "bg-violet-600 text-white shadow"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/10"
              }`}
            >
              <Upload className="h-3.5 w-3.5" /> Upload New Files
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("past")}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all duration-200 flex items-center justify-center gap-1.5 ${
                sourceMode === "past"
                  ? "bg-violet-600 text-white shadow"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/10"
              }`}
            >
              <Layers className="h-3.5 w-3.5" /> Select Past Upload
            </button>
          </div>
        )}

        <AnimatePresence mode="wait">
          {state === "idle" && (
            <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              {/* JD Input */}
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5" /> Job Description ({sourceMode === "past" ? "Required" : "Optional"} — for match ranking)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea placeholder="Paste the job description here to rank candidates by match score..." value={jdText}
                    onChange={e => setJdText(e.target.value)} className="min-h-[80px] resize-y text-sm bg-background/50 border-border/30" />
                </CardContent>
              </Card>

              {sourceMode === "upload" ? (
                <>
                  {/* Drop Zone */}
                  <label htmlFor="bulk-files"
                    className={`relative cursor-pointer block rounded-2xl border-2 border-dashed transition-all duration-300 p-10 text-center ${dragOver ? "border-violet-500 bg-violet-500/5 scale-[1.01]" : "border-border/50 hover:border-violet-500/40 hover:bg-muted/20"
                      }`}
                    onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}>
                    <div className="flex flex-col items-center gap-3">
                      <div className="h-14 w-14 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
                        <Upload className="h-6 w-6 text-violet-500" />
                      </div>
                      <p className="text-lg font-semibold text-foreground">Drop multiple resumes here</p>
                      <p className="text-sm text-muted-foreground">Any file type (PDF, Word, Excel, CSV, JSON, TXT, Images) — up to 100 files at once</p>
                      <div className="flex flex-wrap justify-center gap-2">
                        <Badge variant="outline" className="text-xs border-violet-500/30 text-violet-500"><FileText className="h-3 w-3 mr-1" />PDF / Word</Badge>
                        <Badge variant="outline" className="text-xs border-violet-500/30 text-violet-500"><FileText className="h-3 w-3 mr-1" />CSV / JSON</Badge>
                        <Badge variant="outline" className="text-xs border-violet-500/30 text-violet-500"><FileText className="h-3 w-3 mr-1" />XLSX / TXT</Badge>
                      </div>
                    </div>
                    <input id="bulk-files" type="file" accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.tsv,.json,.jsonl,.txt,.text,.md,.markdown,.html,.htm,.xml,.yaml,.yml,.png,.jpg,.jpeg,.webp,.bmp,.gif,.tiff" multiple className="hidden"
                      onChange={e => { if (e.target.files) addFiles(e.target.files); }} />
                  </label>

                  {/* File List */}
                  {selectedFiles.length > 0 && (
                    <Card className="border-border/40 bg-card/60">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">{selectedFiles.length} Files Selected</CardTitle>
                          <Button size="sm" variant="ghost" className="text-destructive h-7 text-xs" onClick={() => setSelectedFiles([])}>
                            <Trash2 className="h-3 w-3 mr-1" /> Clear All
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="max-h-[200px] overflow-y-auto space-y-1">
                          {selectedFiles.map((f, i) => (
                            <div key={i} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/30 text-sm">
                              <div className="flex items-center gap-2 min-w-0">
                                <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                <span className="truncate">{f.name}</span>
                                <span className="text-xs text-muted-foreground shrink-0">{(f.size / 1024).toFixed(0)}KB</span>
                              </div>
                              <button onClick={() => removeFile(i)} className="text-muted-foreground hover:text-destructive p-1">
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Limit Configuration Section */}
                  <div className="border border-border/10 bg-card/40 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-bold text-foreground flex items-center gap-2">
                        <Users className="h-4 w-4 text-violet-500" />
                        <span>Candidate Processing Limit</span>
                      </div>
                      <div className="flex rounded-lg border border-border/30 overflow-hidden bg-background">
                        <button
                          type="button"
                          onClick={() => setMaxCandidatesMode("all")}
                          className={`px-3 py-1.5 text-xs font-semibold transition-all ${
                            maxCandidatesMode === "all"
                              ? "bg-violet-600 text-white"
                              : "text-muted-foreground hover:bg-muted/40"
                          }`}
                        >
                          Process All
                        </button>
                        <button
                          type="button"
                          onClick={() => setMaxCandidatesMode("custom")}
                          className={`px-3 py-1.5 text-xs font-semibold transition-all ${
                            maxCandidatesMode === "custom"
                              ? "bg-violet-600 text-white"
                              : "text-muted-foreground hover:bg-muted/40"
                          }`}
                        >
                          Custom Limit
                        </button>
                      </div>
                    </div>

                    {maxCandidatesMode === "custom" && (
                      <div className="flex items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
                        <span className="text-xs text-muted-foreground">Maximum candidates to shortlist:</span>
                        <input
                          type="number"
                          min={1}
                          value={customLimit}
                          onChange={(e) => setCustomLimit(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-24 px-3 py-1.5 text-xs rounded-lg border border-border/30 bg-background text-foreground focus:outline-none focus:border-violet-500"
                        />
                      </div>
                    )}
                    <p className="text-[11px] text-muted-foreground leading-normal">
                      If the file contains more candidates than this limit, processing will stop after reaching the limit.
                    </p>
                  </div>

                  <Button onClick={handleProcess} disabled={selectedFiles.length === 0} className="w-full h-12 text-base font-bold gap-2 bg-violet-600 hover:bg-violet-700">
                    <Sparkles className="h-5 w-5" /> Process {selectedFiles.length} Resume{selectedFiles.length !== 1 ? "s" : ""} with AI
                  </Button>
                </>
              ) : (
                <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <Layers className="h-3.5 w-3.5" /> {isDemoMode ? "Select Candidate Pool" : "Select Previous Shortlist Pool"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {loadingPastJobs ? (
                      <div className="py-6 text-center text-xs text-muted-foreground animate-pulse">
                        Loading past shortlist runs...
                      </div>
                    ) : pastJobs.length > 0 ? (
                      <div className="space-y-3">
                        <label htmlFor="past-shortlist-select" className="text-xs text-muted-foreground font-semibold">
                          {isDemoMode ? "Candidate pool to search and filter from:" : "Choose a completed shortlist run to filter on:"}
                        </label>
                        <select
                          id="past-shortlist-select"
                          value={selectedPastJobId}
                          onChange={(e) => setSelectedPastJobId(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-border/30 bg-background text-foreground focus:outline-none focus:border-violet-500"
                        >
                          {pastJobs.map((j) => (
                            <option key={j.job_id} value={j.job_id}>
                              {j.title || `Shortlist ${j.job_id.slice(0, 8)}`} ({j.total_uploaded} candidates)
                              {j.job_id === "default-candidates-pool"
                                ? " — System Pool"
                                : (j.job_id === "demo-data-pool" || j.job_id === "demo-data-pool-all")
                                ? " — Demo Folder (No DB)"
                                : (!isDemoMode && ` — ${new Date(j.created_at).toLocaleString()}`)}
                            </option>
                          ))}
                        </select>
                        <div className="text-[10px] text-muted-foreground bg-muted/5 border border-border/5 p-3 rounded-lg flex items-center gap-2 mt-2">
                          <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                          <span>
                            This will duplicate the candidate profiles from the selected pool and evaluate them using the new Job Description.
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        No completed previous shortlist pools found. Please upload candidate files first.
                      </div>
                    )}

                    <Button
                      onClick={handleRerankPast}
                      disabled={!selectedPastJobId || !jdText.trim()}
                      className="w-full h-12 text-base font-bold gap-2 bg-violet-600 hover:bg-violet-700 mt-2"
                    >
                      <Sparkles className="h-5 w-5" /> Filter and Re-Rank Pool
                    </Button>
                  </CardContent>
                </Card>
              )}
            </motion.div>
          )}

          {(state === "uploading" || state === "processing") && (
            <motion.div key="progress" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                <CardContent className="p-10">
                  <div className="flex flex-col items-center gap-6 text-center">
                    <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                      className="h-16 w-16 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
                      <Sparkles className="h-7 w-7 text-violet-500" />
                    </motion.div>
                    <div>
                      <p className="text-lg font-semibold">{state === "uploading" ? "Uploading files..." : "AI is processing all resumes..."}</p>
                      <p className="text-sm text-muted-foreground mt-1">{selectedFiles.length} files — parsing, scoring, and ranking</p>
                      <p className="text-xs text-violet-500/80 mt-2">This may take a few minutes for large batches</p>
                    </div>
                    <div className="w-full max-w-md">
                      <Progress value={progress} className="h-2" />
                      <p className="text-xs text-muted-foreground mt-2">{Math.round(progress)}%</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {state === "error" && (
            <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Card className="border-destructive/30 bg-destructive/5">
                <CardContent className="p-8 flex flex-col items-center gap-4 text-center">
                  <AlertCircle className="h-8 w-8 text-destructive" />
                  <p className="font-semibold text-destructive">Processing Failed</p>
                  <p className="text-sm text-muted-foreground">{errorMsg}</p>
                  <Button onClick={reset} variant="outline">Try Again</Button>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {state === "success" && result && (
            <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
              {/* Summary bar */}
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-emerald-500" /><span className="font-semibold">Bulk Analysis Complete</span></div>
                  <Badge variant="outline">{result.total_processed} processed</Badge>
                  {result.total_failed > 0 && <Badge variant="destructive">{result.total_failed} failed</Badge>}
                  {shortlisted.size > 0 && <Badge className="bg-violet-500">{shortlisted.size} shortlisted</Badge>}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={handleDownloadReport}><Download className="h-3.5 w-3.5 mr-1.5" />Download Report (TXT)</Button>
                  <Button size="sm" variant="outline" onClick={() => setExportExcelDialogOpen(true)} className="border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"><Download className="h-3.5 w-3.5 mr-1.5" />Download Report (Excel)</Button>
                  <Button size="sm" variant="outline" onClick={handlePrintAllCandidates} className="border-violet-500/30 text-violet-400 hover:bg-violet-500/10"><Download className="h-3.5 w-3.5 mr-1.5" />Download Report (PDF)</Button>
                  <Button size="sm" className="bg-violet-600 hover:bg-violet-700 text-white font-bold" onClick={() => { setActiveDetailIndex(0); setDetailModalOpen(true); }}><Users className="h-3.5 w-3.5 mr-1.5" />View Details of All</Button>
                  <Button size="sm" variant="outline" onClick={reset}><Upload className="h-3.5 w-3.5 mr-1.5" />New Batch</Button>
                </div>
              </div>

              {/* Results Table */}
              <Card className="border-border/40 bg-card/60 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/30 bg-muted/20">
                        <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground w-10">#</th>
                        <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground cursor-pointer select-none" onClick={() => handleSort("name")}>
                          <span className="flex items-center gap-1">Candidate <SortIcon field="name" /></span>
                        </th>
                        <th className="text-center px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground cursor-pointer select-none" onClick={() => handleSort("ats_score")}>
                          <span className="flex items-center justify-center gap-1">ATS <SortIcon field="ats_score" /></span>
                        </th>
                        <th className="text-center px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground cursor-pointer select-none" onClick={() => handleSort("match_score")}>
                          <span className="flex items-center justify-center gap-1">Match <SortIcon field="match_score" /></span>
                        </th>
                        <th className="text-center px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground cursor-pointer select-none" onClick={() => handleSort("total_experience_years")}>
                          <span className="flex items-center justify-center gap-1">Exp <SortIcon field="total_experience_years" /></span>
                        </th>
                        <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground hidden md:table-cell">Skills</th>
                        <th className="text-center px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">Verdict</th>
                        <th className="text-center px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">Status</th>
                        <th className="text-center px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground w-40">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedCandidates.map((c, idx) => {
                        const candidateKey = getCandidateKey(c);
                        const isExpanded = expandedRow === idx;
                        const isFailed = c.status === "Failed";

                        return (
                          <motion.tr key={idx} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.02 }}
                            className={`border-b border-border/10 hover:bg-muted/10 cursor-pointer transition-colors ${shortlisted.has(candidateKey) ? "bg-violet-500/5" : ""} ${isFailed ? "opacity-50" : ""}`}
                            onClick={() => setExpandedRow(isExpanded ? null : idx)}>
                            <td className="px-4 py-3 font-bold text-muted-foreground">{currentPage * limit + idx + 1}</td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-foreground">{c.name}</div>
                              <div className="text-xs text-muted-foreground truncate max-w-[200px]">{c.filename}</div>
                              {isExpanded && c.summary && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-xs text-foreground/70 max-w-md">
                                  {c.summary}
                                </motion.div>
                              )}
                            </td>
                            <td className={`px-4 py-3 text-center font-bold ${getScoreColor(c.ats_score)}`}>{isFailed ? "—" : Math.round(c.ats_score)}</td>
                            <td className={`px-4 py-3 text-center font-bold ${getScoreColor(c.match_score)}`}>{isFailed ? "—" : c.match_score > 0 ? `${Math.round(c.match_score)}%` : "—"}</td>
                            <td className="px-4 py-3 text-center text-muted-foreground">{c.total_experience_years != null ? `${c.total_experience_years}y` : "—"}</td>
                            <td className="px-4 py-3 hidden md:table-cell">
                              <div className="flex flex-wrap gap-1 max-w-[200px]">
                                {c.skills.slice(0, 3).map((s, i) => <Badge key={i} variant="secondary" className="text-[10px]">{s}</Badge>)}
                                {c.skills.length > 3 && <Badge variant="outline" className="text-[10px]">+{c.skills.length - 3}</Badge>}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center">
                              {isFailed ? <Badge variant="destructive" className="text-[10px]">Error</Badge>
                                : c.recommendation ? <Badge variant="outline" className="text-[10px]">{c.recommendation}</Badge>
                                  : <span className="text-muted-foreground text-xs">—</span>}
                            </td>
                            <td className="px-4 py-3 text-center">
                              {isFailed ? <AlertTriangle className="h-3.5 w-3.5 text-destructive mx-auto" />
                                : <CheckCircle className="h-3.5 w-3.5 text-emerald-500 mx-auto" />}
                            </td>
                            <td className="px-4 py-3 text-center" onClick={e => e.stopPropagation()}>
                              <div className="flex justify-center gap-1.5">
                                <Button size="sm" variant="outline" className="h-7 text-[10px] px-2 border-violet-500/30 text-violet-400 hover:bg-violet-500/10"
                                  onClick={() => { setActiveDetailIndex(idx); setDetailModalOpen(true); }}>
                                  View
                                </Button>
                                <Button size="sm" variant={shortlisted.has(candidateKey) ? "default" : "outline"}
                                  className={`h-7 text-[10px] px-2 ${shortlisted.has(candidateKey) ? "bg-violet-500 hover:bg-violet-600" : ""}`}
                                  onClick={() => toggleShortlist(candidateKey)}>
                                  {shortlisted.has(candidateKey) ? "★ Listed" : "Shortlist"}
                                </Button>
                              </div>
                            </td>
                          </motion.tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                {totalCandidates > limit && (
                  <div className="flex items-center justify-between px-6 py-4 border-t border-border/10 bg-muted/10">
                    <div className="text-xs text-muted-foreground">
                      Showing <span className="font-semibold">{currentPage * limit + 1}</span> to{" "}
                      <span className="font-semibold">
                        {Math.min(totalCandidates, (currentPage + 1) * limit)}
                      </span>{" "}
                      of <span className="font-semibold">{totalCandidates}</span> candidates
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => fetchPage(currentPage - 1, sortField, sortDir)}
                        disabled={currentPage === 0}
                        className="h-8 text-xs"
                      >
                        Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => fetchPage(currentPage + 1, sortField, sortDir)}
                        disabled={(currentPage + 1) * limit >= totalCandidates}
                        className="h-8 text-xs"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Candidate Detail Hub Modal */}
      {result && (
        <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
          <DialogContent className="sm:max-w-5xl h-[85vh] p-0 overflow-hidden flex flex-col border border-border bg-background backdrop-blur-xl text-foreground">
            {/* Header */}
            <div className="p-6 border-b border-border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-zinc-100/40 dark:bg-zinc-900/20 shrink-0">
              <div>
                <DialogTitle className="text-lg font-bold font-display text-foreground flex items-center gap-2">
                  <Users className="h-5 w-5 text-violet-500" />
                  Candidate Detail Hub
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-1">
                  Browse detailed evaluation report cards, matching insights, and strengths/weaknesses.
                </DialogDescription>
              </div>
              <div className="flex flex-wrap gap-2 md:mr-8">
                <Button size="sm" className="bg-violet-600 hover:bg-violet-700 text-xs font-semibold gap-1.5 shadow-md shadow-violet-600/10 text-white" onClick={() => handlePrintCandidate(sortedCandidates[activeDetailIndex])}>
                  <Download className="h-3.5 w-3.5" /> Download Report Card (PDF)
                </Button>
                <Button size="sm" variant="outline" className="text-xs font-semibold gap-1.5 border-border hover:bg-muted/30" onClick={handlePrintAllCandidates}>
                  <Download className="h-3.5 w-3.5" /> Download All (PDF)
                </Button>
              </div>
            </div>

            <div className="flex flex-1 overflow-hidden">
              {/* Sidebar Candidate List */}
              <div className="w-64 border-r border-border bg-zinc-100/10 dark:bg-zinc-950/20 overflow-y-auto flex flex-col shrink-0">
                <div className="p-3.5 text-[9px] font-black uppercase tracking-widest text-muted-foreground border-b border-border bg-zinc-100/30 dark:bg-zinc-900/10">
                  Candidates ({sortedCandidates.length})
                </div>
                <div className="flex-1 p-2 space-y-1">
                  {sortedCandidates.map((cand, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveDetailIndex(idx)}
                      className={`w-full text-left p-3 rounded-xl text-sm transition-all border relative flex flex-col gap-1.5 ${activeDetailIndex === idx
                          ? "bg-violet-500/10 border-violet-500/30 text-violet-600 dark:text-violet-400 font-bold"
                          : "bg-transparent border-transparent hover:bg-zinc-100/40 dark:hover:bg-zinc-900/30 text-muted-foreground hover:text-foreground"
                        }`}
                    >
                      {activeDetailIndex === idx && (
                        <div className="absolute left-0 top-3.5 bottom-3.5 w-1 rounded-r-md bg-violet-500" />
                      )}
                      <div className="font-semibold truncate pl-2">{cand.name}</div>
                      <div className="flex items-center justify-between text-xs pl-2">
                        <span className="opacity-85">ATS: <strong className={getScoreColor(cand.ats_score)}>{Math.round(cand.ats_score)}</strong></span>
                        {cand.match_score > 0 && (
                          <span className="opacity-85">Match: <strong className={getScoreColor(cand.match_score)}>{Math.round(cand.match_score)}%</strong></span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Candidate Detailed Report */}
              {sortedCandidates[activeDetailIndex] && (() => {
                const activeCand = sortedCandidates[activeDetailIndex];
                const isFailed = activeCand.status === "Failed";
                return (
                  <div className="flex-1 overflow-y-auto p-8 space-y-6 bg-background">
                    {/* Candidate Profile Summary Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-border pb-6">
                      <div>
                        <h2 className="text-2xl font-bold text-foreground tracking-tight">{activeCand.name}</h2>
                        <p className="text-sm text-muted-foreground mt-1">
                          {activeCand.email || "No email address found"} | {activeCand.filename}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {activeCand.recommendation && (
                            <Badge className="bg-violet-500/15 text-violet-600 dark:text-violet-400 border border-violet-500/30 hover:bg-violet-500/15 text-xs font-semibold">
                              {activeCand.recommendation}
                            </Badge>
                          )}
                          <Badge variant="outline" className="border-border text-muted-foreground text-xs font-semibold">
                            Experience: {activeCand.total_experience_years != null ? `${activeCand.total_experience_years} Years` : "N/A"}
                          </Badge>
                        </div>
                      </div>

                      {!isFailed && (
                        <div className="flex items-center flex-wrap gap-3">
                          <CircularScore
                            score={activeCand.ats_score}
                            label="ATS Score"
                            colorClass={getScoreColor(activeCand.ats_score)}
                            strokeColor={getScoreStrokeColor(activeCand.ats_score)}
                          />
                          {activeCand.match_score > 0 && (
                            <CircularScore
                              score={activeCand.match_score}
                              label="Job Match"
                              colorClass={getScoreColor(activeCand.match_score)}
                              strokeColor={getScoreStrokeColor(activeCand.match_score)}
                            />
                          )}
                        </div>
                      )}
                    </div>

                    {isFailed ? (
                      <div className="p-8 text-center border border-dashed border-destructive/20 rounded-2xl bg-destructive/5 text-destructive">
                        <AlertCircle className="h-8 w-8 mx-auto mb-2 text-destructive" />
                        <p className="font-semibold">Processing Error</p>
                        <p className="text-sm text-muted-foreground mt-1">{activeCand.error || "Unknown error encountered"}</p>
                      </div>
                    ) : (
                      <>
                        {/* Professional Summary */}
                        <div className="bg-zinc-50 dark:bg-zinc-900/25 border border-zinc-200 dark:border-zinc-800/40 p-5 rounded-2xl space-y-2.5">
                          <div className="flex items-center gap-2 text-violet-600 dark:text-violet-400">
                            <Sparkles className="h-4 w-4" />
                            <h3 className="text-xs uppercase font-bold tracking-wider">AI Evaluation Summary</h3>
                          </div>
                          <p className="text-sm leading-relaxed text-foreground/90 font-medium">
                            {activeCand.summary || "No professional summary generated."}
                          </p>
                        </div>

                        {/* Strengths & Weaknesses */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* Strengths Card */}
                          <div className="bg-emerald-500/5 border border-emerald-500/15 dark:border-emerald-500/10 p-5 rounded-2xl space-y-4">
                            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 border-b border-emerald-500/15 dark:border-emerald-500/10 pb-2.5">
                              <CheckCircle className="h-4 w-4 shrink-0" />
                              <h3 className="text-xs uppercase font-bold tracking-wider">Core Strengths</h3>
                            </div>
                            <ul className="space-y-3">
                              {activeCand.strengths && activeCand.strengths.length > 0 ? (
                                activeCand.strengths.map((str, i) => (
                                  <li key={i} className="text-sm text-foreground/90 flex items-start gap-2.5">
                                    <span className="text-emerald-500 shrink-0 mt-0.5 text-base">✓</span>
                                    <span className="leading-relaxed">{str}</span>
                                  </li>
                                ))
                              ) : (
                                <li className="text-xs text-muted-foreground italic">No core strengths highlighted.</li>
                              )}
                            </ul>
                          </div>

                          {/* Weaknesses Card */}
                          <div className="bg-rose-500/5 border border-rose-500/15 dark:border-rose-500/10 p-5 rounded-2xl space-y-4">
                            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 border-b border-rose-500/15 dark:border-rose-500/10 pb-2.5">
                              <AlertCircle className="h-4 w-4 shrink-0" />
                              <h3 className="text-xs uppercase font-bold tracking-wider">Risks & Gaps</h3>
                            </div>
                            <ul className="space-y-3">
                              {activeCand.weaknesses && activeCand.weaknesses.length > 0 ? (
                                activeCand.weaknesses.map((weak, i) => (
                                  <li key={i} className="text-sm text-zinc-800 dark:text-zinc-300 flex items-start gap-2.5">
                                    <span className="text-rose-500 shrink-0 mt-0.5 text-base">✗</span>
                                    <span className="leading-relaxed">{weak}</span>
                                  </li>
                                ))
                              ) : (
                                <li className="text-xs text-muted-foreground italic">No cZiuroHirecal risks identified.</li>
                              )}
                            </ul>
                          </div>
                        </div>

                        {/* Skills & Missing Skills */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-3">
                            <h3 className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Candidate Skills</h3>
                            <div className="flex flex-wrap gap-1.5">
                              {activeCand.skills && activeCand.skills.length > 0 ? (
                                activeCand.skills.map((skill, i) => (
                                  <Badge key={i} variant="secondary" className="bg-emerald-500/5 dark:bg-emerald-500/10 hover:bg-emerald-500/10 dark:hover:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/15 dark:border-emerald-500/20 text-xs px-2.5 py-1 font-semibold">
                                    {skill}
                                  </Badge>
                                ))
                              ) : (
                                <span className="text-xs text-muted-foreground italic">No skills listed.</span>
                              )}
                            </div>
                          </div>

                          <div className="space-y-3">
                            <h3 className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Missing Required Skills</h3>
                            <div className="flex flex-wrap gap-1.5">
                              {activeCand.missing_skills && activeCand.missing_skills.length > 0 ? (
                                activeCand.missing_skills.map((skill, i) => (
                                  <Badge key={i} variant="secondary" className="bg-amber-500/5 dark:bg-amber-500/10 hover:bg-amber-500/10 dark:hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/15 dark:border-amber-500/20 text-xs px-2.5 py-1 font-semibold">
                                    {skill}
                                  </Badge>
                                ))
                              ) : (
                                <span className="text-xs text-muted-foreground italic">No missing skills detected.</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Education Details */}
                        <div className="space-y-3 border-t border-border pt-5">
                          <h3 className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Education History</h3>
                          <div className="bg-zinc-50 dark:bg-zinc-900/15 border border-zinc-200 dark:border-zinc-800/40 p-4 rounded-xl text-sm text-foreground/90 font-medium leading-relaxed">
                            {activeCand.education || "No education history details parsed."}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Excel Export Configuration Modal */}
      {result && (
        <Dialog open={exportExcelDialogOpen} onOpenChange={setExportExcelDialogOpen}>
          <DialogContent className="sm:max-w-md p-6 border border-border bg-background backdrop-blur-xl text-foreground rounded-3xl shadow-2xl">
            <DialogHeader className="space-y-2">
              <DialogTitle className="text-xl font-bold font-display tracking-tight flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center">
                  <Download className="h-4.5 w-4.5 text-emerald-500" />
                </div>
                Configure Excel Export
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Choose the candidate selection limit to customize your shortlist spreadsheet download.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 my-4">
              <div className="flex flex-col gap-2.5">
                {/* All Candidates Option */}
                <button
                  type="button"
                  onClick={() => setExcelLimitMode("all")}
                  className={`flex items-center justify-between p-3.5 rounded-2xl border text-sm text-left transition-all ${
                    excelLimitMode === "all"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold"
                      : "bg-transparent border-border/30 hover:bg-muted/40 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${excelLimitMode === "all" ? "border-emerald-500" : "border-muted-foreground/50"}`}>
                      {excelLimitMode === "all" && <div className="h-2 w-2 rounded-full bg-emerald-500" />}
                    </div>
                    <div>
                      <div className="font-semibold text-foreground">All Candidates</div>
                      <div className="text-xs text-muted-foreground font-normal mt-0.5">Export all processed candidates in the job ({totalCandidates} total).</div>
                    </div>
                  </div>
                </button>

                {/* Top 100 Option */}
                <button
                  type="button"
                  onClick={() => setExcelLimitMode("top100")}
                  className={`flex items-center justify-between p-3.5 rounded-2xl border text-sm text-left transition-all ${
                    excelLimitMode === "top100"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold"
                      : "bg-transparent border-border/30 hover:bg-muted/40 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${excelLimitMode === "top100" ? "border-emerald-500" : "border-muted-foreground/50"}`}>
                      {excelLimitMode === "top100" && <div className="h-2 w-2 rounded-full bg-emerald-500" />}
                    </div>
                    <div>
                      <div className="font-semibold text-foreground">Top 100 Candidates</div>
                      <div className="text-xs text-muted-foreground font-normal mt-0.5">Export only the top 100 candidates ranked by match score.</div>
                    </div>
                  </div>
                </button>

                {/* Custom Option */}
                <div
                  className={`p-3.5 rounded-2xl border transition-all space-y-3 ${
                    excelLimitMode === "custom"
                      ? "bg-emerald-500/10 border-emerald-500/30"
                      : "bg-transparent border-border/30"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExcelLimitMode("custom")}
                    className="w-full flex items-center gap-3 text-sm text-left transition-all"
                  >
                    <div className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${excelLimitMode === "custom" ? "border-emerald-500" : "border-muted-foreground/50"}`}>
                      {excelLimitMode === "custom" && <div className="h-2 w-2 rounded-full bg-emerald-500" />}
                    </div>
                    <div>
                      <div className={`font-semibold ${excelLimitMode === "custom" ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-muted-foreground hover:text-foreground"}`}>Custom Count Limit</div>
                      <div className="text-xs text-muted-foreground mt-0.5">Specify a custom number of top candidates to export.</div>
                    </div>
                  </button>

                  {excelLimitMode === "custom" && (
                    <div className="pl-7 flex items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
                      <span className="text-xs text-muted-foreground">Limit to:</span>
                      <input
                        type="number"
                        min={1}
                        max={totalCandidates}
                        value={excelCustomLimit}
                        onChange={(e) => setExcelCustomLimit(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-24 px-3 py-1.5 text-xs rounded-lg border border-border/30 bg-background text-foreground focus:outline-none focus:border-emerald-500 font-bold"
                      />
                      <span className="text-xs text-muted-foreground">candidates</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex gap-3 justify-end mt-6">
              <Button
                variant="outline"
                onClick={() => setExportExcelDialogOpen(false)}
                className="h-10 text-xs font-semibold rounded-xl"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  const val = excelLimitMode === "all" ? undefined : excelLimitMode === "top100" ? 100 : excelCustomLimit;
                  handleDownloadReportExcel(val);
                }}
                className="h-10 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-2 hover:shadow-emerald-600/10 hover:shadow-lg transition-all"
              >
                <Download className="h-3.5 w-3.5" /> Download Spreadsheet
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Layout>
  );
}
