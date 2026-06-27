import { apiAnalyzeJob, apiGetAnalytics, apiSearchCandidates, apiUploadResume } from "@/api/hiring";
import { Layout } from "@/components/Layout";
import { WorkflowStepper } from "@/components/WorkflowStepper";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type {
  AnalyticsData,
  JobDescriptionData,
  ResumeData,
} from "@/types/hiring";
import { useAuthStore } from "@/store/auth";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Bot,
  Briefcase,
  Calendar,
  CheckCircle,
  ChevronRight,
  Clock,
  Compass,
  CornerDownLeft,
  Crown,
  Database,
  Eye,
  FileText,
  GitCompare,
  Globe,
  GraduationCap,
  Lightbulb,
  MessageCircle,
  MessageSquare,
  Search,
  Server,
  Sparkle,
  Sparkles,
  Star,
  Target,
  TrendingDown,
  TrendingUp,
  Upload,
  User,
  Users,
  Zap,
  Github,
  Twitter,
  Linkedin,
  Heart,
  Mail,
  Send,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

type UploadState = "idle" | "uploading" | "processing" | "success" | "error";

const CHART_COLORS = [
  "oklch(0.65 0.22 280)", // neon purple
  "oklch(0.62 0.22 150)", // neon green/emerald
  "oklch(0.72 0.17 70)", // amber
  "oklch(0.6 0.12 185)", // sky cyan
  "oklch(0.55 0.22 25)", // crimson/rose
  "oklch(0.83 0.19 84)", // yellow
  "oklch(0.77 0.19 70)", // gold
];

// Circular progress ring for ATS score
function RadialScoreRing({ score }: { score: number }) {
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  const getScoreColor = (val: number) => {
    if (val >= 80) return "oklch(0.62 0.22 150)"; // green
    if (val >= 60) return "oklch(0.72 0.17 70)"; // yellow/amber
    return "oklch(0.55 0.22 25)"; // rose/red
  };

  return (
    <div className="relative flex items-center justify-center w-20 h-20 shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="oklch(var(--muted) / 0.3)"
          strokeWidth="6"
        />
        <motion.circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke={getScoreColor(score)}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute text-center">
        <span className="text-sm font-extrabold tracking-tighter text-foreground">
          {score}%
        </span>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  trend,
  subtitle,
  color,
  delay,
  customGauge,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  trend?: string;
  subtitle?: string;
  color: string;
  delay: number;
  customGauge?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35, ease: "easeOut" }}
    >
      <Card className="relative overflow-hidden border-border/20 bg-gradient-to-br from-card/85 to-card/35 backdrop-blur-md hover:border-primary/20 hover:shadow-lg transition-all duration-300 group">
        <div
          className="absolute inset-0 opacity-[0.02] group-hover:opacity-[0.05] transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle at 70% 30%, ${color} 0%, transparent 60%)`,
          }}
        />
        <CardContent className="p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
                {label}
              </p>
              <p className="text-3xl font-extrabold font-display tracking-tight text-foreground truncate">
                {value}
              </p>
              {trend && (
                <div className="flex items-center gap-1.5 select-none">
                  {trend.startsWith("↑") || trend.startsWith("+") ? (
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5 text-rose-500" />
                  )}
                  <span className={`text-xs font-semibold ${trend.startsWith("↑") || trend.startsWith("+") ? "text-emerald-500" : "text-rose-500"}`}>
                    {trend}
                  </span>
                </div>
              )}
              {subtitle && (
                <p className="text-[9px] text-muted-foreground/50">
                  {subtitle}
                </p>
              )}
            </div>

            {customGauge ? (
              customGauge
            ) : (
              <div
                className="h-12 w-12 rounded-xl flex items-center justify-center shrink-0 shadow-inner group-hover:scale-105 transition-transform duration-300"
                style={{
                  background: `${color}12`,
                  border: `1px solid ${color}20`,
                }}
              >
                <Icon className="h-5 w-5" style={{ color }} />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function ActivityItem({
  item,
  index,
}: {
  item: { type: string; description: string; timestamp: string };
  index: number;
}) {
  const iconMap: Record<string, React.ElementType> = {
    upload: FileText,
    analysis: Sparkles,
    ats_check: Target,
    ranking: BarChart3,
    interview: Users,
    job_created: Briefcase,
    delete: Clock,
  };
  const Icon = iconMap[item.type] || Activity;

  const timeAgo = (ts: string) => {
    const diff = Date.now() - new Date(ts).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.3), duration: 0.3 }}
      className="flex items-center gap-3.5 p-3 rounded-xl border border-border/5 bg-card/20 hover:bg-muted/15 transition-all group"
    >
      <div className="h-9 w-9 rounded-lg bg-primary/5 border border-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/10 transition-colors">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-foreground/80 leading-normal line-clamp-1">
          {item.description}
        </p>
        <p className="text-[10px] text-muted-foreground/60 mt-1 flex items-center gap-1">
          <Calendar className="h-2.5 w-2.5" />
          <span>{timeAgo(item.timestamp)}</span>
        </p>
      </div>
    </motion.div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();

  // --- Resume Upload Section State ---
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [resumeData, setResumeData] = useState<ResumeData | null>(null);
  const [resumeId, setResumeId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // --- Job Description Analysis Section State ---
  const [jobText, setJobText] = useState("");
  const [jobLoading, setJobLoading] = useState(false);
  const [jobData, setJobData] = useState<JobDescriptionData | null>(null);

  // --- Dashboard Logic States ---
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [liveSync, setLiveSync] = useState(true);
  const [syncTick, setSyncTick] = useState(0);
  const [isPersonal, setIsPersonal] = useState(true);
  const [copilotQuery, setCopilotQuery] = useState("");
  const [copilotLoading, setCopilotLoading] = useState(false);
  const { user } = useAuthStore();

  // --- Footer Newsletter State & Handler ---
  const [subscriberEmail, setSubscriberEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subscriberEmail || !subscriberEmail.includes("@")) {
      toast.error("Please enter a valid email address.");
      return;
    }
    setSubscribing(true);
    setTimeout(() => {
      toast.success("Subscribed successfully! Welcome to the ZiuroHire AI newsletter.");
      setSubscriberEmail("");
      setSubscribing(false);
    }, 800);
  };

  // --- Analytics Fetcher ---
  const fetchAnalytics = useCallback((showSkeleton = false) => {
    apiGetAnalytics(isPersonal)
      .then((data) => {
        setAnalytics(data);
        setSyncTick((t) => t + 1);
      })
      .catch((err) => {
        console.error("Failed to fetch analytics:", err);
      });
  }, [isPersonal]);

  useEffect(() => {
    fetchAnalytics(true);
  }, [fetchAnalytics]);

  // Live Sync interval polling
  useEffect(() => {
    if (!liveSync) return;
    const timer = setInterval(() => {
      fetchAnalytics(false);
    }, 8000);
    return () => clearInterval(timer);
  }, [liveSync, fetchAnalytics]);

  // --- Resume Upload Handlers ---
  const handleResumeUpload = useCallback(
    async (file: File) => {
      const ext = file.name.split(".").pop()?.toLowerCase();
      const allowed = ["pdf", "docx", "doc", "xlsx", "xls", "csv", "tsv", "json", "jsonl", "txt", "text", "md", "markdown", "html", "htm", "xml", "yaml", "yml", "png", "jpg", "jpeg", "webp", "bmp", "gif", "tiff"];
      if (!ext || !allowed.includes(ext)) {
        toast.error("Unsupported file type. Please upload a PDF, Word, Excel, CSV, JSON, TXT, or Image file.");
        return;
      }
      if (file.size > 500 * 1024 * 1024) {
        toast.error("File too large. Maximum size is 500MB.");
        return;
      }

      setSelectedFile(file);
      setUploadState("uploading");
      setUploadProgress(0);
      setUploadError("");

      // Progress simulation
      const progressTimer = setInterval(() => {
        setUploadProgress((p) => {
          if (p >= 40) {
            clearInterval(progressTimer);
            return 40;
          }
          return p + 5;
        });
      }, 100);

      try {
        setUploadProgress(50);
        setUploadState("processing");

        const result = await apiUploadResume(file, (pct) =>
          setUploadProgress(50 + pct / 2),
        );

        clearInterval(progressTimer);
        setUploadProgress(100);
        setUploadState("success");
        setResumeData(result.resume_data);
        setResumeId(result.resume_id);
        toast.success(
          `Resume uploaded! Extracted data for ${result.resume_data.name || "candidate"}`,
        );

        // Trigger instant database sync!
        fetchAnalytics(false);
      } catch (err: unknown) {
        clearInterval(progressTimer);
        setUploadState("error");
        const msg = err instanceof Error ? err.message : "Upload failed";
        setUploadError(msg);
        toast.error(msg);
      }
    },
    [fetchAnalytics],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleResumeUpload(file);
    },
    [handleResumeUpload],
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleResumeUpload(file);
    },
    [handleResumeUpload],
  );

  const resetResumeUpload = () => {
    setUploadState("idle");
    setUploadProgress(0);
    setResumeData(null);
    setResumeId(null);
    setUploadError("");
    setSelectedFile(null);
  };

  // --- Job Description Analysis Handlers ---
  const handleJobAnalyze = async () => {
    if (jobText.trim().length < 10) {
      toast.error("Please enter a longer job description");
      return;
    }
    setJobLoading(true);
    try {
      const result = await apiAnalyzeJob(jobText);
      setJobData(result.job_data);
      toast.success("Job description analyzed!");

      // Trigger instant database sync!
      fetchAnalytics(false);
    } catch {
      toast.error("Analysis failed");
    } finally {
      setJobLoading(false);
    }
  };

  const resetJobAnalysis = () => {
    setJobData(null);
    setJobText("");
  };

  // Dashboard Data Setup
  const dashData = analytics || {
    total_candidates: 0, total_jobs: 0, total_matches: 0, average_ats_score: 0,
    total_interviews: 0, total_searches: 0, total_ats_checks: 0,
    hiring_rate: 0, interview_conversion: 0, user_name: "",
    skill_distribution: [], experience_distribution: [], education_distribution: [],
    top_skills: [], hiring_funnel: [], recent_activity: [],
    recent_resumes: [], active_jobs: [], top_candidates: [],
    ai_insights: [], recruiter_leaderboard: [], upload_trend: [], system_status: [],
  };

  const funnelData = dashData.hiring_funnel || [];
  const skillsData = dashData.top_skills || [];
  const expData = dashData.experience_distribution || [];
  const eduData = dashData.education_distribution || [];
  const activityData = dashData.recent_activity || [];
  const recentResumes = dashData.recent_resumes || [];
  const activeJobs = dashData.active_jobs || [];
  const topCandidates = dashData.top_candidates || [];
  const aiInsights = dashData.ai_insights || [];
  const leaderboard = dashData.recruiter_leaderboard || [];
  const uploadTrend = dashData.upload_trend || [];
  const systemStatus = dashData.system_status || [];
  const userName = dashData.user_name || user?.name || "Recruiter";

  const totalExperienceCandidates = expData.reduce(
    (sum, item) => sum + (item.count || 0),
    0,
  );
  const totalEducationDegrees = eduData.reduce(
    (sum, item) => sum + (item.count || 0),
    0,
  );

  const todayUploads = activityData.filter(a => a.type === "upload").length;
  const todayAnalyses = activityData.filter(a => a.type === "analysis").length;
  const todayInterviews = activityData.filter(a => a.type === "interview").length;
  const todayMatches = activityData.filter(a => a.type === "ranking").length;

  const handleCopilotSearch = async () => {
    if (!copilotQuery.trim()) return;
    setCopilotLoading(true);
    try { await apiSearchCandidates(copilotQuery); navigate({ to: "/search" }); }
    catch { /* handled on search page */ }
    finally { setCopilotLoading(false); }
  };

  const suggestedPrompts = [
    "Find AI Engineers", "Compare top candidates", "Find Python developers",
    "Generate interview questions", "Show Docker experience",
  ];

  const handleScrollToWorkspace = () => {
    document
      .getElementById("recruitment-workspace")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <Layout>
      <div className="space-y-12 max-w-full mx-auto pb-10 md:px-8">
        {/* Professional, modern and beautiful HeroSection */}
        <div className="relative overflow-hidden rounded-3xl border border-border/15 bg-gradient-to-br from-card via-card/90 to-background/50 p-6 md:p-5 shadow-2xl backdrop-blur-md min-h-[88vh] lg:h-[88vh] flex flex-col justify-center">
          {/* Ambient flowing glows */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute top-0 right-0 w-[500px] h-[300px] bg-primary/10 rounded-full blur-[110px] animate-pulse" />
            <div className="absolute bottom-0 left-1/4 w-[400px] h-[250px] bg-accent/8 rounded-full blur-[90px]" />
          </div>

          <div className="flex flex-col items-center justify-center text-center h-full max-w-5xl mx-auto space-y-6 relative z-10 py-4">
            {/* Top Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/20 bg-primary/5 dark:bg-primary/10 text-primary text-xs font-semibold tracking-wider select-none">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>AI-Powered Hiring Intelligence</span>
            </div>

            {/* Title */}
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-black font-display tracking-tight text-foreground leading-[1.1] max-w-5xl">
              Smarter Hiring.<span className="bg-gradient-to-r from-blue-500 via-blue-600 to-indigo-500 bg-clip-text text-transparent dark:from-blue-400 dark:to-indigo-400"> Better Outcomes.</span>
            </h1>

            {/* Subtitle */}
            <p className="text-xs md:text-sm text-muted-foreground/80 leading-relaxed max-w-2xl px-4">
              ZiuroHire AI helps job seekers improve their profile and get matched with the right jobs, while helping companies discover, evaluate, and shortlist the best talent.
            </p>

            {/* Try Demo Hero Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
              <Button
                size="lg"
                className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 border-none shadow-lg shadow-violet-500/20 px-8 font-bold gap-2 text-white h-12 rounded-xl group transition-all duration-300 hover:scale-[1.03]"
                onClick={() => navigate({ to: "/bulk-shortlist" as string, search: { demo: "true" } as any })}
              >
                <Sparkles className="h-4.5 w-4.5 text-violet-200 group-hover:rotate-12 transition-transform" />
                Try Demo (100k Candidate Pool)
                <ArrowRight className="h-4 w-4 text-violet-200 group-hover:translate-x-0.5 transition-transform" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="border-border/60 hover:bg-card/40 hover:text-foreground text-muted-foreground px-8 font-semibold h-12 rounded-xl transition-all duration-300"
                onClick={handleScrollToWorkspace}
              >
                Explore Workspace
              </Button>
            </div>

            {/* ─── Three Workflow Gateway Cards ─────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  title: "Be Our Member",
                  desc: "Upload your resume, receive an AI-powered ATS score, improve your resume, discover missing skills, and increase your chances of getting hired.",
                  icon: <Target className="h-6 w-6" />,
                  cta: "Upload Resume",
                  to: "/resume-checker",
                  gradient: "from-primary/20 via-primary/5 to-transparent",
                  border: "border-primary/20 hover:border-primary/40",
                  iconBg: "bg-primary/10 text-primary",
                  btnClass: "",
                },
                {
                  title: "Hire Professionals",
                  desc: "Create a job posting and let ZiuroHire AI analyze, rank, and recommend the best candidates using semantic AI matching.",
                  icon: <Briefcase className="h-6 w-6" />,
                  cta: "Post a Job",
                  to: "/hire-professionals",
                  gradient: "from-blue-500/20 via-blue-500/5 to-transparent",
                  border: "border-blue-500/20 hover:border-blue-500/40",
                  iconBg: "bg-blue-500/10 text-blue-500",
                  btnClass: "bg-blue-600 hover:bg-blue-700 border-blue-600",
                },
                {
                  title: "Bulk Shortlist",
                  desc: "Upload multiple resumes, compare every candidate against your job description, and instantly receive an AI-powered ranked shortlist.",
                  icon: <Users className="h-6 w-6" />,
                  cta: "Upload & Shortlist",
                  to: "/bulk-shortlist",
                  gradient: "from-violet-500/20 via-violet-500/5 to-transparent",
                  border: "border-violet-500/20 hover:border-violet-500/40",
                  iconBg: "bg-violet-500/10 text-violet-500",
                  btnClass: "bg-violet-600 hover:bg-violet-700 border-violet-600",
                },
              ].map((card, i) => (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: i * 0.1 }}
                >
                  <Link to={card.to as string}>
                    <Card className={`relative overflow-hidden border ${card.border} bg-card/60 backdrop-blur-md shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02] cursor-pointer group h-full`}>
                      {/* Gradient glow */}
                      <div className={`absolute inset-0 bg-gradient-to-br ${card.gradient} opacity-50 group-hover:opacity-80 transition-opacity pointer-events-none`} />
                      <CardContent className="relative z-10 p-6 flex flex-col h-full">
                        <div className={`h-12 w-12 rounded-xl ${card.iconBg} border border-current/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                          {card.icon}
                        </div>
                        <h3 className="text-lg font-bold font-display text-foreground mb-2">{card.title}</h3>
                        <p className="text-xs text-muted-foreground leading-relaxed flex-1 mb-4">{card.desc}</p>
                        <Button className={`w-full gap-2 font-semibold ${card.btnClass}`} onClick={e => e.stopPropagation()}>
                          {card.cta}
                          <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                        </Button>
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              ))}
            </div>



          </div>

          {/* Interactive Flow Stepper at bottom of Hero (Rounded Full/Premium layout) */}
          <div className="relative z-10 bg-zinc-100/30 dark:bg-zinc-900/10 backdrop-blur-md border border-zinc-200/50 dark:border-zinc-800/50 p-6 md:p-8 rounded-[2rem] shadow-sm space-y-6 ">
            <div className="flex items-center justify-between flex-wrap gap-4 border-b border-zinc-200/50 dark:border-zinc-800/50 pb-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700/50">
                <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                <span className="text-[9px] uppercase tracking-widest font-black text-muted-foreground">
                  Recruitment Diagnostics Flow
                </span>
              </div>
              {/* <p className="text-xs text-muted-foreground max-w-md text-left md:text-right">
                Explore our fully integrated AI hiring pipeline — click any diagnostic phase to learn more.
              </p> */}
            </div>
            <WorkflowStepper layout="horizontal" showDescription={true} />
          </div>
        </div>



        {/* ═══════════════════════════════════════════════════════════════ */}
        {/* COMPREHENSIVE DASHBOARD (Embedded Bottom Section)              */}
        {/* ═══════════════════════════════════════════════════════════════ */}
        <div id="analytics-dashboard" className="space-y-8 pt-8 border-t border-border/15 scroll-mt-6">
          {/* Dashboard Header with Toggle + Live Sync */}
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold font-display tracking-tight text-foreground">
                {isPersonal ? "Personal Dashboard" : "Universal Dashboard"}
              </h2>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {isPersonal ? "Your private workspace — real-time MongoDB data" : "Organization-wide hiring intelligence"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 bg-card/40 border border-border/10 rounded-xl p-1 select-none shadow-sm backdrop-blur-sm">
                <button onClick={() => setIsPersonal(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 ${isPersonal ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground hover:bg-muted/10"}`}>
                  <User className="h-3 w-3 inline-block mr-1.5 -mt-0.5" />Personal
                </button>
                <button onClick={() => setIsPersonal(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 ${!isPersonal ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground hover:bg-muted/10"}`}>
                  <Globe className="h-3 w-3 inline-block mr-1.5 -mt-0.5" />Universal
                </button>
              </div>
              <div className="flex items-center gap-3 bg-card/40 border border-border/10 rounded-xl px-4 py-2 select-none shadow-sm backdrop-blur-sm">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    {liveSync && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />}
                    <span className={`relative inline-flex rounded-full h-2 w-2 ${liveSync ? "bg-emerald-500" : "bg-muted-foreground/30"}`} />
                  </span>
                  <Label htmlFor="live-sync-home" className="text-xs font-semibold cursor-pointer text-foreground/80">
                    {liveSync ? "Live" : "Paused"}
                  </Label>
                </div>
                <Switch id="live-sync-home" checked={liveSync} onCheckedChange={setLiveSync} className="data-[state=checked]:bg-emerald-500 scale-90" />
                {liveSync && syncTick > 1 && (
                  <span className="text-[9px] font-mono text-muted-foreground/50 border-l border-border/20 pl-2">v{syncTick}</span>
                )}
              </div>
            </div>
          </motion.div>

          <AnimatePresence mode="wait">
            {isPersonal ? (
              <motion.div key="personal-home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-8">

                {/* PERSONAL: Hero Welcome */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                  <Card className="border-border/20 bg-gradient-to-br from-primary/5 via-card/50 to-card/30 backdrop-blur-md overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-72 h-72 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />
                    <CardContent className="p-6 relative z-10">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="space-y-3">
                          <h2 className="text-xl font-extrabold font-display tracking-tight text-foreground">
                            Welcome back, {userName.split(" ")[0]} 👋
                          </h2>
                          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
                            <p className="text-xs text-muted-foreground flex items-center gap-2">
                              <Upload className="h-3 w-3 text-blue-400" /><span className="font-semibold text-foreground">{todayUploads}</span> resumes uploaded
                            </p>
                            <p className="text-xs text-muted-foreground flex items-center gap-2">
                              <Sparkles className="h-3 w-3 text-purple-400" /><span className="font-semibold text-foreground">{todayAnalyses}</span> AI analyses
                            </p>
                            <p className="text-xs text-muted-foreground flex items-center gap-2">
                              <Calendar className="h-3 w-3 text-cyan-400" /><span className="font-semibold text-foreground">{todayInterviews}</span> interviews
                            </p>
                            <p className="text-xs text-muted-foreground flex items-center gap-2">
                              <Target className="h-3 w-3 text-emerald-400" /><span className="font-semibold text-foreground">{todayMatches}</span> matches
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Link to="/resume/upload" className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-card/60 border border-border/20 hover:border-primary/30 hover:bg-card/80 transition-all text-foreground/80 hover:text-foreground">
                            <Upload className="h-3.5 w-3.5" />Upload Resume
                          </Link>
                          <Link to="/jobs" className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-card/60 border border-border/20 hover:border-primary/30 hover:bg-card/80 transition-all text-foreground/80 hover:text-foreground">
                            <Briefcase className="h-3.5 w-3.5" />Create Job
                          </Link>
                          <Link to="/chat" className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-card/60 border border-border/20 hover:border-primary/30 hover:bg-card/80 transition-all text-foreground/80 hover:text-foreground">
                            <Bot className="h-3.5 w-3.5" />Ask AI
                          </Link>
                          <Link to="/interview" className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-card/60 border border-border/20 hover:border-primary/30 hover:bg-card/80 transition-all text-foreground/80 hover:text-foreground">
                            <MessageSquare className="h-3.5 w-3.5" />Interviews
                          </Link>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>

                {/* PERSONAL: KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <StatCard icon={Users} label="My Candidates" value={dashData.total_candidates} trend={`↑ ${dashData.total_candidates > 0 ? "Active" : "0"}`} subtitle="Resumes in your pipeline" color="oklch(0.65 0.22 280)" delay={0.06} />
                  <StatCard icon={Briefcase} label="My Active Jobs" value={dashData.total_jobs} trend={`↑ ${dashData.total_jobs} open`} subtitle="Job specs created" color="oklch(0.62 0.22 150)" delay={0.1} />
                  <StatCard icon={Calendar} label="My Interviews" value={dashData.total_interviews} subtitle="Interview sessions generated" color="oklch(0.6 0.12 185)" delay={0.14} />
                  <StatCard icon={BarChart3} label="Average ATS Score" value={dashData.average_ats_score > 0 ? `${dashData.average_ats_score}%` : "—"} subtitle="Across all checked resumes" color="oklch(0.72 0.17 70)" delay={0.18}
                    customGauge={dashData.average_ats_score > 0 ? <RadialScoreRing score={dashData.average_ats_score} /> : undefined} />
                  <StatCard icon={Target} label="AI Matches" value={dashData.total_matches} subtitle="Ranking operations" color="oklch(0.55 0.22 25)" delay={0.22} />
                  <StatCard icon={Search} label="ATS Checks" value={dashData.total_ats_checks} subtitle="Compatibility checks" color="oklch(0.83 0.19 84)" delay={0.26} />
                </div>

                {/* PERSONAL: AI Recruiter Copilot */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                  <Card className="border-border/20 bg-gradient-to-br from-primary/5 via-card/60 to-card/30 backdrop-blur-md overflow-hidden">
                    <CardContent className="p-6">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                          <Bot className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="text-sm font-extrabold text-foreground">AI Recruiter Copilot</h3>
                          <p className="text-[10px] text-muted-foreground">Search candidates, get insights, generate questions</p>
                        </div>
                      </div>
                      <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
                        <input type="text" value={copilotQuery} onChange={(e) => setCopilotQuery(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleCopilotSearch()}
                          placeholder="Find Python developers with FastAPI experience..."
                          className="w-full pl-11 pr-24 py-3.5 rounded-xl bg-card/60 border border-border/20 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/20 transition-all" />
                        <button onClick={handleCopilotSearch} disabled={copilotLoading}
                          className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-all disabled:opacity-50">
                          {copilotLoading ? "..." : "Search"}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-3">
                        {suggestedPrompts.map((p) => (
                          <button key={p} onClick={() => setCopilotQuery(p)}
                            className="text-[10px] px-3 py-1.5 rounded-lg bg-card/40 border border-border/10 text-muted-foreground hover:text-foreground hover:border-primary/20 transition-all">{p}</button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>

                {/* PERSONAL: Top Candidate Recommendations */}
                {topCandidates.length > 0 && (
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.34 }}>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <Star className="h-4 w-4 text-amber-400" />
                        <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">Top Candidate Recommendations</h3>
                      </div>
                      <Link to="/search" className="text-[10px] text-primary font-semibold flex items-center gap-1 hover:underline">View All <ArrowRight className="h-3 w-3" /></Link>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {topCandidates.slice(0, 6).map((c, i) => (
                        <motion.div key={c.resume_id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.36 + i * 0.05 }}>
                          <Card className="border-border/20 bg-gradient-to-b from-card/80 to-card/40 hover:border-primary/20 hover:shadow-lg transition-all group h-full">
                            <CardContent className="p-5">
                              <div className="flex items-start justify-between mb-3">
                                <div className="flex items-center gap-3">
                                  <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center font-bold text-sm text-primary">{c.name.charAt(0)}</div>
                                  <div>
                                    <p className="text-sm font-bold text-foreground">{c.name}</p>
                                    <p className="text-[10px] text-muted-foreground">{c.experience > 0 ? `${c.experience} yrs exp` : "N/A"}</p>
                                  </div>
                                </div>
                                <RadialScoreRing score={Math.round(c.ats_score)} />
                              </div>
                              <div className="flex flex-wrap gap-1.5 mb-3">
                                {c.skills.slice(0, 4).map((s) => (
                                  <Badge key={s} variant="outline" className="text-[9px] px-2 py-0 bg-primary/5 border-primary/10 text-primary/80">{s}</Badge>
                                ))}
                              </div>
                              <p className="text-[10px] text-muted-foreground/70 leading-relaxed">{c.recommendation}</p>
                              <Link to="/resume/$resumeId" params={{ resumeId: c.resume_id }}
                                className="mt-3 flex items-center gap-1.5 text-[10px] text-primary font-semibold hover:underline">
                                <Eye className="h-3 w-3" />Quick View
                              </Link>
                            </CardContent>
                          </Card>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* PERSONAL: Recent Resume Analyses Table */}
                {recentResumes.length > 0 && (
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Recent Resume Analyses</CardTitle>
                            <CardDescription className="text-[10px] text-muted-foreground/60">Latest evaluations from your pipeline</CardDescription>
                          </div>
                          <Link to="/resume/upload" className="text-[10px] text-primary font-semibold flex items-center gap-1 hover:underline">Upload New <Upload className="h-3 w-3" /></Link>
                        </div>
                      </CardHeader>
                      <CardContent className="p-0">
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b border-border/10">
                                <th className="text-left py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Candidate</th>
                                <th className="text-left py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Role</th>
                                <th className="text-center py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">ATS Score</th>
                                <th className="text-center py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Skills</th>
                                <th className="text-center py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Status</th>
                                <th className="text-right py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {recentResumes.map((r, i) => {
                                const scoreBadgeColor = r.ats_score >= 80 ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                                  : r.ats_score >= 60 ? "text-amber-400 bg-amber-500/10 border-amber-500/20"
                                    : "text-rose-400 bg-rose-500/10 border-rose-500/20";
                                const statusStyles: Record<string, string> = {
                                  "Uploaded": "bg-blue-500/10 text-blue-400 border-blue-500/20",
                                  "Analyzed": "bg-purple-500/10 text-purple-400 border-purple-500/20",
                                  "ATS Checked": "bg-amber-500/10 text-amber-400 border-amber-500/20",
                                  "Interviewed": "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
                                };
                                return (
                                  <motion.tr key={r.resume_id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 + i * 0.03 }}
                                    className="border-b border-border/5 hover:bg-muted/5 transition-colors">
                                    <td className="py-3 px-4">
                                      <div className="flex items-center gap-2.5">
                                        <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/15 flex items-center justify-center text-xs font-bold text-primary">{r.name.charAt(0)}</div>
                                        <span className="font-semibold text-foreground/90">{r.name}</span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-4 text-muted-foreground">{r.role || "—"}</td>
                                    <td className="py-3 px-4 text-center">
                                      <Badge variant="outline" className={`${scoreBadgeColor} text-[10px] font-bold px-2 py-0.5`}>{r.ats_score > 0 ? `${Math.round(r.ats_score)}%` : "—"}</Badge>
                                    </td>
                                    <td className="py-3 px-4 text-center text-muted-foreground">{r.skills_count}</td>
                                    <td className="py-3 px-4 text-center">
                                      <Badge variant="outline" className={`${statusStyles[r.status] || "bg-muted/10 text-muted-foreground border-border/20"} text-[10px] font-semibold px-2 py-0.5`}>{r.status}</Badge>
                                    </td>
                                    <td className="py-3 px-4 text-right">
                                      <Link to="/resume/$resumeId" params={{ resumeId: r.resume_id }} className="text-primary hover:underline font-semibold inline-flex items-center gap-1">View <ArrowUpRight className="h-3 w-3" /></Link>
                                    </td>
                                  </motion.tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}

                {/* PERSONAL: Active Jobs */}
                {activeJobs.length > 0 && (
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.42 }}>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <Briefcase className="h-4 w-4 text-emerald-400" />
                        <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">My Active Jobs</h3>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {activeJobs.map((j, i) => (
                        <motion.div key={j.job_id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.44 + i * 0.04 }}>
                          <Card className="border-border/20 bg-gradient-to-b from-card/80 to-card/40 hover:border-emerald-500/20 hover:shadow-lg transition-all group h-full">
                            <CardContent className="p-5">
                              <div className="flex items-center gap-2 mb-3">
                                <div className="h-8 w-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                                  <Briefcase className="h-4 w-4 text-emerald-400" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-foreground truncate">{j.role}</p>
                                  {j.company && <p className="text-[10px] text-muted-foreground">{j.company}</p>}
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-3 mb-3">
                                <div className="text-center p-2 rounded-lg bg-card/40 border border-border/10">
                                  <p className="text-lg font-bold text-foreground">{j.candidates}</p>
                                  <p className="text-[9px] text-muted-foreground uppercase">Candidates</p>
                                </div>
                                <div className="text-center p-2 rounded-lg bg-card/40 border border-border/10">
                                  <p className="text-lg font-bold text-foreground">{j.top_match > 0 ? `${j.top_match}%` : "—"}</p>
                                  <p className="text-[9px] text-muted-foreground uppercase">Top Match</p>
                                </div>
                              </div>
                              <span className="text-[10px] text-muted-foreground">{j.interviews} interviews</span>
                            </CardContent>
                          </Card>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* PERSONAL: Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.46 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Hiring Funnel</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6">
                        {funnelData.length > 0 ? (
                          <ResponsiveContainer width="100%" height={250}>
                            <AreaChart data={funnelData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                              <defs><linearGradient id="funnelColorHome" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="oklch(0.65 0.22 280)" stopOpacity={0.4} /><stop offset="95%" stopColor="oklch(0.65 0.22 280)" stopOpacity={0.01} /></linearGradient></defs>
                              <XAxis dataKey="stage" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} />
                              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} />
                              <Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} />
                              <Area type="monotone" dataKey="count" stroke="oklch(0.65 0.22 280)" strokeWidth={2} fillOpacity={1} fill="url(#funnelColorHome)" />
                            </AreaChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="h-[250px] flex flex-col items-center justify-center text-muted-foreground/50 text-xs gap-2">
                            <Activity className="h-7 w-7 text-muted-foreground/20" /><span>Upload resumes to generate pipeline</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Skills Matrix</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6">
                        {skillsData.length > 0 ? (
                          <ResponsiveContainer width="100%" height={250}>
                            <BarChart data={skillsData} layout="vertical" margin={{ left: -10, right: 10 }}>
                              <defs><linearGradient id="skillsGradHome" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="oklch(0.62 0.22 150)" stopOpacity={0.8} /><stop offset="100%" stopColor="oklch(0.6 0.12 185)" stopOpacity={0.8} /></linearGradient></defs>
                              <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} />
                              <YAxis dataKey="skill" type="category" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} width={90} />
                              <Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} />
                              <Bar dataKey="count" fill="url(#skillsGradHome)" radius={[0, 6, 6, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="h-[250px] flex flex-col items-center justify-center text-muted-foreground/50 text-xs gap-2">
                            <Award className="h-7 w-7 text-muted-foreground/20" /><span>Upload resumes to see skills</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                </div>

                {/* Experience, Education, Activity */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.54 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md h-full">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Experience Ranges</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6 flex-1 flex flex-col justify-center">
                        {expData.some((d) => d.count > 0) ? (
                          <div className="relative w-full h-[200px] flex items-center justify-center">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart><Pie data={expData} dataKey="count" nameKey="range" cx="50%" cy="50%" outerRadius={75} innerRadius={50} strokeWidth={3} stroke="oklch(var(--card))">
                                {expData.map((_e, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                              </Pie><Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} /></PieChart>
                            </ResponsiveContainer>
                            <div className="absolute text-center select-none"><span className="text-xl font-black text-foreground">{totalExperienceCandidates}</span><p className="text-[9px] text-muted-foreground font-semibold uppercase tracking-wider">Profiles</p></div>
                          </div>
                        ) : (
                          <div className="h-[200px] flex flex-col items-center justify-center text-muted-foreground/50 text-xs gap-1.5"><Clock className="h-6 w-6 text-muted-foreground/20" /><span>No data</span></div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.58 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md h-full">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Education Levels</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6 flex-1 flex flex-col justify-center">
                        {eduData.some((d) => d.count > 0) ? (
                          <div className="relative w-full h-[200px] flex items-center justify-center">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart><Pie data={eduData} dataKey="count" nameKey="level" cx="50%" cy="50%" outerRadius={75} innerRadius={50} strokeWidth={3} stroke="oklch(var(--card))">
                                {eduData.map((_e, i) => <Cell key={i} fill={CHART_COLORS[(i + 3) % CHART_COLORS.length]} />)}
                              </Pie><Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} /></PieChart>
                            </ResponsiveContainer>
                            <div className="absolute text-center select-none"><span className="text-xl font-black text-foreground">{totalEducationDegrees}</span><p className="text-[9px] text-muted-foreground font-semibold uppercase tracking-wider">Degrees</p></div>
                          </div>
                        ) : (
                          <div className="h-[200px] flex flex-col items-center justify-center text-muted-foreground/50 text-xs gap-1.5"><GraduationCap className="h-6 w-6 text-muted-foreground/20" /><span>No data</span></div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.62 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md h-full flex flex-col">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Recent Activity</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-4 flex-1 overflow-hidden">
                        {activityData.length > 0 ? (
                          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                            {activityData.slice(0, 10).map((item, i) => <ActivityItem key={i} item={item} index={i} />)}
                          </div>
                        ) : (
                          <div className="h-[200px] flex flex-col items-center justify-center text-muted-foreground/50 text-xs gap-2">
                            <Activity className="h-6 w-6 text-muted-foreground/20 animate-pulse" /><span>No activity yet</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                </div>
              </motion.div>
            ) : (
              /* UNIVERSAL DASHBOARD */
              <motion.div key="universal-home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-8">
                {/* UNIVERSAL: KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard icon={Users} label="Total Candidates" value={dashData.total_candidates} trend={`↑ ${dashData.total_candidates} in pool`} subtitle="Organization-wide" color="oklch(0.65 0.22 280)" delay={0.06} />
                  <StatCard icon={Briefcase} label="Open Jobs" value={dashData.total_jobs} subtitle="Active specifications" color="oklch(0.62 0.22 150)" delay={0.1} />
                  <StatCard icon={BarChart3} label="Avg ATS Score" value={dashData.average_ats_score > 0 ? `${dashData.average_ats_score}%` : "—"} color="oklch(0.72 0.17 70)" delay={0.14}
                    customGauge={dashData.average_ats_score > 0 ? <RadialScoreRing score={dashData.average_ats_score} /> : undefined} />
                  <StatCard icon={Target} label="AI Matches" value={dashData.total_matches} subtitle="Ranking operations" color="oklch(0.55 0.22 25)" delay={0.18} />
                  <StatCard icon={Calendar} label="Interviews" value={dashData.total_interviews} subtitle="Total sessions" color="oklch(0.6 0.12 185)" delay={0.22} />
                  <StatCard icon={Zap} label="Hiring Rate" value={dashData.hiring_rate > 0 ? `${dashData.hiring_rate}%` : "—"} color="oklch(0.83 0.19 84)" delay={0.26} />
                  <StatCard icon={Search} label="ATS Checks" value={dashData.total_ats_checks} color="oklch(0.77 0.19 70)" delay={0.3} />
                  <StatCard icon={Activity} label="Conversion" value={dashData.interview_conversion > 0 ? `${dashData.interview_conversion}%` : "—"} color="oklch(0.65 0.22 280)" delay={0.34} />
                </div>

                {/* UNIVERSAL: Pipeline + Upload Trend */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.36 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Hiring Pipeline</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6">
                        {funnelData.length > 0 ? (
                          <div className="space-y-3">
                            {funnelData.map((stage, i) => {
                              const maxCount = Math.max(...funnelData.map(s => s.count), 1);
                              const pct = (stage.count / maxCount) * 100;
                              return (
                                <motion.div key={stage.stage} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.38 + i * 0.06 }}>
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="text-xs font-semibold text-foreground/80">{stage.stage}</span>
                                    <span className="text-xs font-bold text-foreground">{stage.count}</span>
                                  </div>
                                  <div className="h-3 rounded-full bg-muted/10 overflow-hidden">
                                    <motion.div className="h-full rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}
                                      initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ delay: 0.4 + i * 0.06, duration: 0.8, ease: "easeOut" }} />
                                  </div>
                                  {i < funnelData.length - 1 && <div className="flex justify-center py-1"><ChevronRight className="h-3 w-3 text-muted-foreground/30 rotate-90" /></div>}
                                </motion.div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="h-[260px] flex flex-col items-center justify-center text-muted-foreground/50 text-sm gap-2">
                            <Activity className="h-8 w-8 text-muted-foreground/20" /><span>No pipeline data</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Upload Trend (14 days)</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6">
                        {uploadTrend.length > 0 ? (
                          <ResponsiveContainer width="100%" height={260}>
                            <AreaChart data={uploadTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                              <defs><linearGradient id="uploadGradHome" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="oklch(0.62 0.22 150)" stopOpacity={0.4} /><stop offset="95%" stopColor="oklch(0.62 0.22 150)" stopOpacity={0.01} /></linearGradient></defs>
                              <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 9, fill: "oklch(var(--muted-foreground))" }} />
                              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} allowDecimals={false} />
                              <Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} />
                              <Area type="monotone" dataKey="count" stroke="oklch(0.62 0.22 150)" strokeWidth={2} fillOpacity={1} fill="url(#uploadGradHome)" />
                            </AreaChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="h-[260px] flex flex-col items-center justify-center text-muted-foreground/50 text-sm gap-2">
                            <TrendingUp className="h-8 w-8 text-muted-foreground/20" /><span>No trend data</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                </div>

                {/* UNIVERSAL: Skills + Candidate Analytics */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.44 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Skill Intelligence</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6">
                        {skillsData.length > 0 ? (
                          <ResponsiveContainer width="100%" height={260}>
                            <BarChart data={skillsData} layout="vertical" margin={{ left: -10, right: 10 }}>
                              <defs><linearGradient id="skillsGradHomeU" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="oklch(0.62 0.22 150)" stopOpacity={0.8} /><stop offset="100%" stopColor="oklch(0.6 0.12 185)" stopOpacity={0.8} /></linearGradient></defs>
                              <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} />
                              <YAxis dataKey="skill" type="category" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} width={90} />
                              <Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} />
                              <Bar dataKey="count" fill="url(#skillsGradHomeU)" radius={[0, 6, 6, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="h-[260px] flex flex-col items-center justify-center text-muted-foreground/50 text-sm gap-2">
                            <Award className="h-8 w-8 text-muted-foreground/20" /><span>No data</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.48 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Candidate Analytics</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider text-center mb-2">Experience</p>
                            {expData.some(d => d.count > 0) ? (
                              <div className="relative h-[200px] flex items-center justify-center">
                                <ResponsiveContainer width="100%" height="100%">
                                  <PieChart><Pie data={expData} dataKey="count" nameKey="range" cx="50%" cy="50%" outerRadius={60} innerRadius={40} strokeWidth={2} stroke="oklch(var(--card))">
                                    {expData.map((_e, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                                  </Pie><Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "10px" }} /></PieChart>
                                </ResponsiveContainer>
                                <div className="absolute text-center"><span className="text-lg font-black text-foreground">{totalExperienceCandidates}</span></div>
                              </div>
                            ) : <div className="h-[200px] flex items-center justify-center text-muted-foreground/30 text-xs">No data</div>}
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider text-center mb-2">Education</p>
                            {eduData.some(d => d.count > 0) ? (
                              <div className="relative h-[200px] flex items-center justify-center">
                                <ResponsiveContainer width="100%" height="100%">
                                  <PieChart><Pie data={eduData} dataKey="count" nameKey="level" cx="50%" cy="50%" outerRadius={60} innerRadius={40} strokeWidth={2} stroke="oklch(var(--card))">
                                    {eduData.map((_e, i) => <Cell key={i} fill={CHART_COLORS[(i + 3) % CHART_COLORS.length]} />)}
                                  </Pie><Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "10px" }} /></PieChart>
                                </ResponsiveContainer>
                                <div className="absolute text-center"><span className="text-lg font-black text-foreground">{totalEducationDegrees}</span></div>
                              </div>
                            ) : <div className="h-[200px] flex items-center justify-center text-muted-foreground/30 text-xs">No data</div>}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </div>

                {/* UNIVERSAL: Recruiter Leaderboard */}
                {leaderboard.length > 0 && (
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.52 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <div className="flex items-center gap-2"><Crown className="h-4 w-4 text-amber-400" /><CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Recruiter Performance</CardTitle></div>
                      </CardHeader>
                      <CardContent className="p-0">
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead><tr className="border-b border-border/10">
                              <th className="text-left py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">#</th>
                              <th className="text-left py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Recruiter</th>
                              <th className="text-center py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Reviewed</th>
                              <th className="text-center py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Interviews</th>
                              <th className="text-center py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Avg Score</th>
                            </tr></thead>
                            <tbody>
                              {leaderboard.map((r, i) => {
                                const scoreColor = r.avg_score >= 80 ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" : r.avg_score >= 60 ? "text-amber-400 bg-amber-500/10 border-amber-500/20" : "text-rose-400 bg-rose-500/10 border-rose-500/20";
                                return (
                                  <motion.tr key={r.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.54 + i * 0.04 }}
                                    className="border-b border-border/5 hover:bg-muted/5 transition-colors">
                                    <td className="py-3 px-4">{i === 0 ? <Crown className="h-4 w-4 text-amber-400" /> : <span className="text-muted-foreground font-mono">{i + 1}</span>}</td>
                                    <td className="py-3 px-4">
                                      <div className="flex items-center gap-2.5">
                                        <div className="h-7 w-7 rounded-lg bg-primary/10 border border-primary/15 flex items-center justify-center text-[10px] font-bold text-primary">{r.name.charAt(0)}</div>
                                        <span className="font-semibold text-foreground/90">{r.name}</span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-4 text-center font-semibold text-foreground">{r.reviewed}</td>
                                    <td className="py-3 px-4 text-center text-muted-foreground">{r.interviews}</td>
                                    <td className="py-3 px-4 text-center"><Badge variant="outline" className={`${scoreColor} text-[10px] font-bold px-2 py-0.5`}>{r.avg_score > 0 ? `${r.avg_score}%` : "—"}</Badge></td>
                                  </motion.tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}

                {/* UNIVERSAL: AI Insights */}
                {aiInsights.length > 0 && (
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
                    <div className="flex items-center gap-2 mb-4"><Lightbulb className="h-4 w-4 text-amber-400" /><h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">AI-Generated Insights</h3></div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {aiInsights.map((insight, i) => {
                        const styles: Record<string, { icon: React.ElementType; border: string; bg: string; iconColor: string }> = {
                          trend: { icon: TrendingUp, border: "border-blue-500/20", bg: "from-blue-500/5", iconColor: "text-blue-400" },
                          success: { icon: CheckCircle, border: "border-emerald-500/20", bg: "from-emerald-500/5", iconColor: "text-emerald-400" },
                          warning: { icon: AlertTriangle, border: "border-amber-500/20", bg: "from-amber-500/5", iconColor: "text-amber-400" },
                          info: { icon: Sparkles, border: "border-purple-500/20", bg: "from-purple-500/5", iconColor: "text-purple-400" },
                        };
                        const s = styles[insight.insight_type] || styles.info;
                        const InsightIcon = s.icon;
                        return (
                          <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.62 + i * 0.05 }}>
                            <Card className={`${s.border} bg-gradient-to-br ${s.bg} to-card/30 hover:shadow-md transition-all`}>
                              <CardContent className="p-5">
                                <div className="flex items-start gap-3">
                                  <div className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0 bg-card/60 border border-border/10">
                                    <InsightIcon className={`h-4 w-4 ${s.iconColor}`} />
                                  </div>
                                  <p className="text-xs text-foreground/80 leading-relaxed pt-1">{insight.text}</p>
                                </div>
                              </CardContent>
                            </Card>
                          </motion.div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {/* UNIVERSAL: Activity + System Status */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.66 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md h-full flex flex-col">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Organization Activity</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-4 flex-1 overflow-hidden">
                        {activityData.length > 0 ? (
                          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                            {activityData.slice(0, 15).map((item, i) => <ActivityItem key={i} item={item} index={i} />)}
                          </div>
                        ) : (
                          <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground/50 text-xs gap-2">
                            <Activity className="h-6 w-6 text-muted-foreground/20 animate-pulse" /><span>No activity</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                  <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}>
                    <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md h-full flex flex-col">
                      <CardHeader className="pb-3 border-b border-border/10">
                        <div className="flex items-center gap-2"><Server className="h-4 w-4 text-emerald-400" /><CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">System Health</CardTitle></div>
                      </CardHeader>
                      <CardContent className="pt-4 flex-1">
                        <div className="space-y-3">
                          {systemStatus.map((s, i) => {
                            const cfg = s.status === "healthy" ? { dot: "bg-emerald-500", bg: "bg-emerald-500/5 border-emerald-500/15" }
                              : s.status === "warning" ? { dot: "bg-amber-500", bg: "bg-amber-500/5 border-amber-500/15" }
                                : { dot: "bg-rose-500", bg: "bg-rose-500/5 border-rose-500/15" };
                            const statusBadge = s.status === "healthy" ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                              : s.status === "warning" ? "text-amber-400 bg-amber-500/10 border-amber-500/20"
                                : "text-rose-400 bg-rose-500/10 border-rose-500/20";
                            return (
                              <motion.div key={s.service} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.72 + i * 0.04 }}
                                className={`flex items-center justify-between p-3 rounded-xl border ${cfg.bg} transition-all`}>
                                <div className="flex items-center gap-3">
                                  <Database className="h-4 w-4 text-muted-foreground/60" />
                                  <span className="text-xs font-semibold text-foreground/80">{s.service}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="relative flex h-2 w-2">
                                    {s.status === "healthy" && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-50" />}
                                    <span className={`relative inline-flex rounded-full h-2 w-2 ${cfg.dot}`} />
                                  </span>
                                  <Badge variant="outline" className={`${statusBadge} text-[10px] font-semibold px-2 py-0.5`}>{s.status}</Badge>
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Professional, modern and beautiful Footer */}
        <motion.footer
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.8 }}
          className="relative overflow-hidden rounded-3xl border border-border/15 bg-gradient-to-br from-card/85 via-card/50 to-background/90 p-8 md:p-12 shadow-2xl backdrop-blur-lg mt-8"
        >
          {/* Ambient flowing glows */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute bottom-0 right-1/4 w-[300px] h-[150px] bg-primary/10 rounded-full blur-[80px] animate-pulse" />
            <div className="absolute top-0 left-10 w-[200px] h-[100px] bg-accent/5 rounded-full blur-[60px]" />
          </div>

          <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 md:gap-12">
            {/* Brand identity column */}
            <div className="lg:col-span-4 space-y-6">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/ZiuroHire_logo.png"
                  alt="ZiuroHire AI Logo"
                  className="h-9 w-9 object-contain rounded-lg border border-border/20 shadow-sm transition-transform duration-300 hover:scale-105"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
                <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-foreground via-foreground/95 to-muted-foreground bg-clip-text text-transparent">
                  ZiuroHire AI
                </span>
              </div>
              <p className="text-xs text-muted-foreground/80 leading-relaxed max-w-sm">
                Next-generation cognitive recruitment intelligence environment. Model talent profiles, map organizational roles, check ATS compatibility, and run interactive agentic sourcing.
              </p>

              {/* Social Icons */}
              <div className="flex items-center gap-3">
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 w-8 rounded-lg flex items-center justify-center border border-border/40 bg-card/40 text-muted-foreground hover:text-foreground hover:bg-muted hover:border-primary/30 transition-all duration-300 hover:-translate-y-0.5 shadow-sm group"
                  title="GitHub"
                >
                  <Github className="h-4 w-4 transition-transform group-hover:scale-110" />
                </a>
                <a
                  href="https://twitter.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 w-8 rounded-lg flex items-center justify-center border border-border/40 bg-card/40 text-muted-foreground hover:text-foreground hover:bg-muted hover:border-primary/30 transition-all duration-300 hover:-translate-y-0.5 shadow-sm group"
                  title="Twitter"
                >
                  <Twitter className="h-4 w-4 transition-transform group-hover:scale-110" />
                </a>
                <a
                  href="https://linkedin.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 w-8 rounded-lg flex items-center justify-center border border-border/40 bg-card/40 text-muted-foreground hover:text-foreground hover:bg-muted hover:border-primary/30 transition-all duration-300 hover:-translate-y-0.5 shadow-sm group"
                  title="LinkedIn"
                >
                  <Linkedin className="h-4 w-4 transition-transform group-hover:scale-110" />
                </a>
              </div>
            </div>

            {/* Links Columns */}
            <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-6">
              {/* Features Column */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Features</h4>
                <ul className="space-y-2.5">
                  <li>
                    <Link to="/resume/upload" className="text-xs text-muted-foreground hover:text-primary transition-colors hover:pl-0.5 duration-200 block">
                      Resume Ingestion
                    </Link>
                  </li>
                  <li>
                    <Link to="/ats" className="text-xs text-muted-foreground hover:text-primary transition-colors hover:pl-0.5 duration-200 block">
                      ATS Checker
                    </Link>
                  </li>
                  <li>
                    <Link to="/candidates/rank" className="text-xs text-muted-foreground hover:text-primary transition-colors hover:pl-0.5 duration-200 block">
                      ATS Ranker
                    </Link>
                  </li>
                  <li>
                    <Link to="/interview" className="text-xs text-muted-foreground hover:text-primary transition-colors hover:pl-0.5 duration-200 block">
                      Interview Planner
                    </Link>
                  </li>
                  <li>
                    <Link to="/candidates/compare" className="text-xs text-muted-foreground hover:text-primary transition-colors hover:pl-0.5 duration-200 block">
                      Compare Hub
                    </Link>
                  </li>
                </ul>
              </div>

              {/* Resources Column */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Platform</h4>
                <ul className="space-y-2.5">
                  <li>
                    <Link to="/dashboard" className="text-xs text-muted-foreground hover:text-primary transition-colors hover:pl-0.5 duration-200 block">
                      Analytics
                    </Link>
                  </li>
                  <li>
                    <a href="#recruitment-workspace" onClick={handleScrollToWorkspace} className="text-xs text-muted-foreground hover:text-primary transition-colors hover:pl-0.5 duration-200 block">
                      Workspace
                    </a>
                  </li>
                  <li>
                    <span className="text-xs text-muted-foreground/60 hover:text-primary transition-colors hover:pl-0.5 duration-200 block cursor-not-allowed">
                      Developer API
                    </span>
                  </li>
                  <li>
                    <span className="text-xs text-muted-foreground/60 hover:text-primary transition-colors hover:pl-0.5 duration-200 block cursor-not-allowed">
                      System Status
                    </span>
                  </li>
                </ul>
              </div>

              {/* Corporate Column */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Company</h4>
                <ul className="space-y-2.5">
                  <li>
                    <span className="text-xs text-muted-foreground/60 hover:text-primary transition-colors hover:pl-0.5 duration-200 block cursor-not-allowed">
                      About Us
                    </span>
                  </li>
                  <li>
                    <span className="text-xs text-muted-foreground/60 hover:text-primary transition-colors hover:pl-0.5 duration-200 block cursor-not-allowed">
                      Careers
                    </span>
                  </li>
                  <li>
                    <span className="text-xs text-muted-foreground/60 hover:text-primary transition-colors hover:pl-0.5 duration-200 block cursor-not-allowed">
                      Enterprise
                    </span>
                  </li>
                  <li>
                    <span className="text-xs text-muted-foreground/60 hover:text-primary transition-colors hover:pl-0.5 duration-200 block cursor-not-allowed">
                      Security
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Interactive Newsletter */}
            <div className="lg:col-span-3 space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Stay Updated</h4>
              <p className="text-xs text-muted-foreground/80 leading-relaxed">
                Subscribe to get notifications about feature releases and recruiter toolkits.
              </p>

              <form onSubmit={handleSubscribe} className="space-y-2 pt-1">
                <div className="relative flex items-center">
                  <Mail className="absolute left-3 h-3.5 w-3.5 text-muted-foreground/75" />
                  <input
                    type="email"
                    value={subscriberEmail}
                    onChange={(e) => setSubscriberEmail(e.target.value)}
                    placeholder="name@company.com"
                    disabled={subscribing}
                    className="w-full pl-9 pr-12 py-2 rounded-xl text-xs bg-card/60 border border-border/30 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary disabled:opacity-50 transition-all duration-300"
                  />
                  <button
                    type="submit"
                    disabled={subscribing}
                    className="absolute right-1 p-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center"
                    title="Subscribe"
                  >
                    {subscribing ? (
                      <span className="h-3 w-3 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Send className="h-3 w-3" />
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-muted-foreground/50">
                  No spam. Unsubscribe at any time.
                </p>
              </form>
            </div>
          </div>

          {/* Divider and Bottom Bar */}
          <div className="relative z-10 border-t border-border/10 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
              <span>&copy; {new Date().getFullYear()} ZiuroHire AI. All rights reserved.</span>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-muted-foreground/60">
              <span>Built with</span>
              <Heart className="h-3.5 w-3.5 text-red-500 fill-red-500 animate-pulse" />
              <span>by</span>
              <span className="font-semibold text-foreground/80 hover:text-primary transition-colors cursor-default">
                ZiuroHire AI Team
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs text-muted-foreground/70">
              <span className="hover:text-primary transition-colors cursor-pointer">Privacy Policy</span>
              <span className="hover:text-primary transition-colors cursor-pointer">Terms of Service</span>
            </div>
          </div>
        </motion.footer>
      </div>
    </Layout>
  );
}
