import { apiGetAnalytics, apiSearchCandidates, apiGetBulkJobs, apiBulkRerank } from "@/api/hiring";
import { Layout } from "@/components/Layout";
import { Skeleton } from "@/components/LoadingSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { AnalyticsData, BulkJobStatusResponse } from "@/types/hiring";
import { useAuthStore } from "@/store/auth";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Activity,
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
  Crown,
  Database,
  Eye,
  FileText,
  Filter,
  Globe,
  GraduationCap,
  Lightbulb,
  MessageSquare,
  Search,
  Server,
  Sparkles,
  Star,
  Target,
  TrendingDown,
  TrendingUp,
  Upload,
  User,
  Users,
  Zap,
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

const CHART_COLORS = [
  "oklch(0.65 0.22 280)", // neon purple
  "oklch(0.62 0.22 150)", // neon green/emerald
  "oklch(0.72 0.17 70)", // amber
  "oklch(0.6 0.12 185)", // sky cyan
  "oklch(0.55 0.22 25)", // crimson/rose
  "oklch(0.83 0.19 84)", // yellow
  "oklch(0.77 0.19 70)", // gold
];

// ─── Radial ATS Score Ring ──────────────────────────────────────────────────
function RadialScoreRing({ score, size = 80 }: { score: number; size?: number }) {
  const radius = size * 0.4;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  const getScoreColor = (val: number) => {
    if (val >= 80) return "oklch(0.62 0.22 150)";
    if (val >= 60) return "oklch(0.72 0.17 70)";
    return "oklch(0.55 0.22 25)";
  };
  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg className="w-full h-full -rotate-90" viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="oklch(var(--muted) / 0.3)" strokeWidth="6" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke={getScoreColor(score)} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute text-center">
        <span className="text-sm font-extrabold tracking-tighter text-foreground">{score}%</span>
      </div>
    </div>
  );
}

// ─── KPI Stat Card ──────────────────────────────────────────────────────────
function StatCard({
  icon: Icon, label, value, trend, subtitle, color, delay, customGauge,
}: {
  icon: React.ElementType; label: string; value: string | number; trend?: string;
  subtitle?: string; color: string; delay: number; customGauge?: React.ReactNode;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.35, ease: "easeOut" }}>
      <Card className="relative overflow-hidden border-border/20 bg-gradient-to-br from-card/80 to-card/30 backdrop-blur-md hover:border-primary/20 hover:shadow-lg transition-all duration-300 group">
        <div className="absolute inset-0 opacity-[0.02] group-hover:opacity-[0.05] transition-opacity duration-300"
          style={{ background: `radial-gradient(circle at 70% 30%, ${color} 0%, transparent 60%)` }} />
        <CardContent className="p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">{label}</p>
              <p className="text-2xl font-extrabold font-display tracking-tight text-foreground truncate">{value}</p>
              {trend && (
                <div className="flex items-center gap-1.5 select-none">
                  {trend.startsWith("↑") || trend.startsWith("+") ? (
                    <TrendingUp className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <TrendingDown className="h-3 w-3 text-rose-500" />
                  )}
                  <span className={`text-[10px] font-semibold ${trend.startsWith("↑") || trend.startsWith("+") ? "text-emerald-500" : "text-rose-500"}`}>{trend}</span>
                </div>
              )}
              {subtitle && <p className="text-[9px] text-muted-foreground/50">{subtitle}</p>}
            </div>
            {customGauge ? customGauge : (
              <div className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 shadow-inner group-hover:scale-105 transition-transform duration-300"
                style={{ background: `${color}12`, border: `1px solid ${color}20` }}>
                <Icon className="h-5 w-5" style={{ color }} />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// ─── Activity Item ──────────────────────────────────────────────────────────
function ActivityItem({ item, index }: { item: { type: string; description: string; timestamp: string }; index: number }) {
  const iconMap: Record<string, React.ElementType> = {
    upload: FileText, analysis: Sparkles, ats_check: Target, ranking: BarChart3,
    interview: Users, job_created: Briefcase, delete: Clock, search: Search,
  };
  const Icon = iconMap[item.type] || Activity;
  const statusColors: Record<string, string> = {
    upload: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    analysis: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    ats_check: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    ranking: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    interview: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    job_created: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
  };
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
    <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.3), duration: 0.3 }}
      className="flex items-center gap-3.5 p-3 rounded-xl border border-border/5 bg-card/20 hover:bg-muted/15 transition-all group">
      <div className="h-9 w-9 rounded-lg bg-primary/5 border border-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/10 transition-colors">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-foreground/80 leading-normal line-clamp-1">{item.description}</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[9px] text-muted-foreground/60 flex items-center gap-1">
            <Calendar className="h-2.5 w-2.5" />{timeAgo(item.timestamp)}
          </span>
          <Badge variant="outline" className={`text-[8px] px-1.5 py-0 h-4 ${statusColors[item.type] || "bg-muted/10 text-muted-foreground border-border/20"}`}>
            {item.type.replace("_", " ")}
          </Badge>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Score Badge ────────────────────────────────────────────────────────────
function ScoreBadge({ score }: { score: number }) {
  const color = score >= 80 ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
    : score >= 60 ? "text-amber-400 bg-amber-500/10 border-amber-500/20"
      : "text-rose-400 bg-rose-500/10 border-rose-500/20";
  return (
    <Badge variant="outline" className={`${color} text-[10px] font-bold px-2 py-0.5`}>
      {score > 0 ? `${score}%` : "—"}
    </Badge>
  );
}

// ─── Status Badge ───────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    "Uploaded": "bg-blue-500/10 text-blue-400 border-blue-500/20",
    "Analyzed": "bg-purple-500/10 text-purple-400 border-purple-500/20",
    "ATS Checked": "bg-amber-500/10 text-amber-400 border-amber-500/20",
    "Interviewed": "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    "healthy": "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    "warning": "bg-amber-500/10 text-amber-400 border-amber-500/20",
    "offline": "bg-rose-500/10 text-rose-400 border-rose-500/20",
    // Bulk job status mapping
    "pending": "bg-amber-500/10 text-amber-400 border-amber-500/20",
    "processing": "bg-blue-500/10 text-blue-400 border-blue-500/20 animate-pulse",
    "completed": "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    "failed": "bg-rose-500/10 text-rose-400 border-rose-500/20",
  };
  const key = styles[status] ? status : status.toLowerCase();
  return (
    <Badge variant="outline" className={`${styles[key] || "bg-muted/10 text-muted-foreground border-border/20"} text-[10px] font-semibold px-2 py-0.5 capitalize`}>
      {status}
    </Badge>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN DASHBOARD PAGE
// ═══════════════════════════════════════════════════════════════════════════
export default function DashboardPage() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveSync, setLiveSync] = useState(true);
  const [syncTick, setSyncTick] = useState(0);
  const [isPersonal, setIsPersonal] = useState(true);
  const [copilotQuery, setCopilotQuery] = useState("");
  const [copilotLoading, setCopilotLoading] = useState(false);
  const { user } = useAuthStore();
  const navigate = useNavigate();

  // Bulk jobs states
  const [bulkJobs, setBulkJobs] = useState<BulkJobStatusResponse[]>([]);
  const [rerankDialogOpen, setRerankDialogOpen] = useState(false);
  const [selectedJobForRerank, setSelectedJobForRerank] = useState<BulkJobStatusResponse | null>(null);
  const [newJdText, setNewJdText] = useState("");
  const [submittingRerank, setSubmittingRerank] = useState(false);

  // Fetch bulk jobs list
  useEffect(() => {
    if (isPersonal) {
      apiGetBulkJobs()
        .then((data) => {
          const sorted = [...data].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          setBulkJobs(sorted);
        })
        .catch((err) => console.error("Failed to fetch bulk jobs:", err));
    }
  }, [isPersonal, syncTick]);

  const handleRerankSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJobForRerank || !newJdText.trim()) return;
    setSubmittingRerank(true);
    try {
      const res = await apiBulkRerank(selectedJobForRerank.job_id, newJdText);
      toast.success("Job re-ranking initiated in the background!");
      setRerankDialogOpen(false);
      setNewJdText("");
      navigate({ to: "/bulk-shortlist" as string, search: { jobId: res.job_id } as any });
    } catch (err: any) {
      toast.error(err.message || "Failed to initiate re-ranking");
    } finally {
      setSubmittingRerank(false);
    }
  };

  const fetchAnalytics = useCallback((showSkeleton = false) => {
    if (showSkeleton) setLoading(true);
    apiGetAnalytics(isPersonal)
      .then((data) => { setAnalytics(data); setSyncTick((t) => t + 1); })
      .catch((err) => console.error("Failed to fetch analytics:", err))
      .finally(() => { if (showSkeleton) setLoading(false); });
  }, [isPersonal]);

  useEffect(() => { fetchAnalytics(true); }, [fetchAnalytics]);

  useEffect(() => {
    if (!liveSync) return;
    const timer = setInterval(() => fetchAnalytics(false), 8000);
    return () => clearInterval(timer);
  }, [liveSync, fetchAnalytics]);

  const handleCopilotSearch = async () => {
    if (!copilotQuery.trim()) return;
    setCopilotLoading(true);
    try {
      await apiSearchCandidates(copilotQuery);
      navigate({ to: "/search" });
    } catch { /* handled on search page */ }
    finally { setCopilotLoading(false); }
  };

  if (loading) {
    return (
      <Layout>
        <div className="space-y-6 p-2 max-w-7xl mx-auto">
          <div className="flex items-center justify-between border-b border-border/10 pb-4">
            <div className="space-y-2"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-72" /></div>
            <Skeleton className="h-8 w-24" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
          </div>
          <Skeleton className="h-32 rounded-2xl" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Skeleton className="h-[350px] rounded-2xl" />
            <Skeleton className="h-[350px] rounded-2xl" />
          </div>
        </div>
      </Layout>
    );
  }

  const d = analytics || {
    total_candidates: 0, total_jobs: 0, total_matches: 0, average_ats_score: 0,
    total_interviews: 0, total_searches: 0, total_ats_checks: 0,
    hiring_rate: 0, interview_conversion: 0, user_name: "",
    skill_distribution: [], experience_distribution: [], education_distribution: [],
    top_skills: [], hiring_funnel: [], recent_activity: [],
    recent_resumes: [], active_jobs: [], top_candidates: [],
    ai_insights: [], recruiter_leaderboard: [], upload_trend: [], system_status: [],
  };

  const funnelData = d.hiring_funnel || [];
  const skillsData = d.top_skills || [];
  const expData = d.experience_distribution || [];
  const eduData = d.education_distribution || [];
  const activityData = d.recent_activity || [];
  const recentResumes = d.recent_resumes || [];
  const activeJobs = d.active_jobs || [];
  const topCandidates = d.top_candidates || [];
  const aiInsights = d.ai_insights || [];
  const leaderboard = d.recruiter_leaderboard || [];
  const uploadTrend = d.upload_trend || [];
  const systemStatus = d.system_status || [];
  const userName = d.user_name || user?.name || "Recruiter";

  const totalExperienceCandidates = expData.reduce((sum, item) => sum + (item.count || 0), 0);
  const totalEducationDegrees = eduData.reduce((sum, item) => sum + (item.count || 0), 0);

  // Count today's activity by type
  const todayUploads = activityData.filter(a => a.type === "upload").length;
  const todayAnalyses = activityData.filter(a => a.type === "analysis").length;
  const todayInterviews = activityData.filter(a => a.type === "interview").length;
  const todayMatches = activityData.filter(a => a.type === "ranking").length;

  const suggestedPrompts = [
    "Find AI Engineers", "Compare top candidates", "Find Python developers with FastAPI",
    "Generate interview questions", "Show resumes with Docker experience",
  ];

  return (
    <Layout>
      <div className="space-y-8 p-1 max-w-7xl mx-auto">
        {/* ═══════════════════════════════════════════════════════════════ */}
        {/* DASHBOARD HEADER                                               */}
        {/* ═══════════════════════════════════════════════════════════════ */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/10 pb-5">
          <div>
            <h1 className="text-2xl font-extrabold font-display tracking-tight text-foreground">
              {isPersonal ? "Personal Dashboard" : "Universal Dashboard"}
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              {isPersonal ? "Your private recruiter workspace — real-time data from MongoDB" : "Organization-wide hiring intelligence — all teams, all data"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* Personal vs Universal Switcher */}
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
            {/* Live Sync */}
            <div className="flex items-center gap-3 bg-card/40 border border-border/10 rounded-xl px-4 py-2 select-none shadow-sm backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  {liveSync && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />}
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${liveSync ? "bg-emerald-500" : "bg-muted-foreground/30"}`} />
                </span>
                <Label htmlFor="live-sync" className="text-xs font-semibold cursor-pointer text-foreground/80">
                  {liveSync ? "Live" : "Paused"}
                </Label>
              </div>
              <Switch id="live-sync" checked={liveSync} onCheckedChange={setLiveSync} className="data-[state=checked]:bg-emerald-500 scale-90" />
              {liveSync && syncTick > 1 && (
                <span className="text-[9px] font-mono text-muted-foreground/50 border-l border-border/20 pl-2">v{syncTick}</span>
              )}
            </div>
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          {isPersonal ? (
            <motion.div key="personal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-8">
              {/* ═══════════════════════════════════════════════════════════ */}
              {/* PERSONAL: HERO WELCOME SECTION                             */}
              {/* ═══════════════════════════════════════════════════════════ */}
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
                            <Sparkles className="h-3 w-3 text-purple-400" /><span className="font-semibold text-foreground">{todayAnalyses}</span> AI analyses completed
                          </p>
                          <p className="text-xs text-muted-foreground flex items-center gap-2">
                            <Calendar className="h-3 w-3 text-cyan-400" /><span className="font-semibold text-foreground">{todayInterviews}</span> interviews scheduled
                          </p>
                          <p className="text-xs text-muted-foreground flex items-center gap-2">
                            <Target className="h-3 w-3 text-emerald-400" /><span className="font-semibold text-foreground">{todayMatches}</span> match operations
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

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* PERSONAL: KPI CARDS                                        */}
              {/* ═══════════════════════════════════════════════════════════ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <StatCard icon={Users} label="My Candidates" value={d.total_candidates} trend={`↑ ${d.total_candidates > 0 ? "Active" : "0"}`} subtitle="Resumes in your pipeline" color="oklch(0.65 0.22 280)" delay={0.06} />
                <StatCard icon={Briefcase} label="My Active Jobs" value={d.total_jobs} trend={`↑ ${d.total_jobs} open`} subtitle="Job specs created" color="oklch(0.62 0.22 150)" delay={0.1} />
                <StatCard icon={Calendar} label="My Interviews" value={d.total_interviews} subtitle="Interview sessions generated" color="oklch(0.6 0.12 185)" delay={0.14} />
                <StatCard icon={BarChart3} label="Average ATS Score" value={d.average_ats_score > 0 ? `${d.average_ats_score}%` : "—"} subtitle="Across all checked resumes" color="oklch(0.72 0.17 70)" delay={0.18}
                  customGauge={d.average_ats_score > 0 ? <RadialScoreRing score={d.average_ats_score} size={70} /> : undefined} />
                <StatCard icon={Target} label="AI Matches" value={d.total_matches} subtitle="Ranking operations performed" color="oklch(0.55 0.22 25)" delay={0.22} />
                <StatCard icon={Search} label="ATS Checks" value={d.total_ats_checks} subtitle="ATS compatibility checks run" color="oklch(0.83 0.19 84)" delay={0.26} />
              </div>

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* PERSONAL: AI RECRUITER COPILOT                             */}
              {/* ═══════════════════════════════════════════════════════════ */}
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
                      <input
                        type="text" value={copilotQuery}
                        onChange={(e) => setCopilotQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleCopilotSearch()}
                        placeholder="Find Python developers with FastAPI experience..."
                        className="w-full pl-11 pr-24 py-3.5 rounded-xl bg-card/60 border border-border/20 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/20 transition-all"
                      />
                      <button onClick={handleCopilotSearch} disabled={copilotLoading}
                        className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-all disabled:opacity-50">
                        {copilotLoading ? "Searching..." : "Search"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {suggestedPrompts.map((p) => (
                        <button key={p} onClick={() => { setCopilotQuery(p); }}
                          className="text-[10px] px-3 py-1.5 rounded-lg bg-card/40 border border-border/10 text-muted-foreground hover:text-foreground hover:border-primary/20 transition-all">
                          {p}
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* PERSONAL: TOP CANDIDATE RECOMMENDATIONS                    */}
              {/* ═══════════════════════════════════════════════════════════ */}
              {topCandidates.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.34 }}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Star className="h-4 w-4 text-amber-400" />
                      <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">Top Candidate Recommendations</h3>
                    </div>
                    <Link to="/search" className="text-[10px] text-primary font-semibold flex items-center gap-1 hover:underline">
                      View All <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {topCandidates.slice(0, 6).map((c, i) => (
                      <motion.div key={c.resume_id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.36 + i * 0.05 }}>
                        <Card className="border-border/20 bg-gradient-to-b from-card/80 to-card/40 hover:border-primary/20 hover:shadow-lg transition-all group h-full">
                          <CardContent className="p-5">
                            <div className="flex items-start justify-between mb-3">
                              <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center font-bold text-sm text-primary">
                                  {c.name.charAt(0)}
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-foreground">{c.name}</p>
                                  <p className="text-[10px] text-muted-foreground">{c.experience > 0 ? `${c.experience} yrs exp` : "Experience N/A"}</p>
                                </div>
                              </div>
                              <RadialScoreRing score={Math.round(c.ats_score)} size={50} />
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

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* PERSONAL: RECENT RESUME ANALYSES TABLE                     */}
              {/* ═══════════════════════════════════════════════════════════ */}
              {recentResumes.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Recent Resume Analyses</CardTitle>
                          <CardDescription className="text-[10px] text-muted-foreground/60">Latest candidate evaluations from your pipeline</CardDescription>
                        </div>
                        <Link to="/resume/upload" className="text-[10px] text-primary font-semibold flex items-center gap-1 hover:underline">
                          Upload New <Upload className="h-3 w-3" />
                        </Link>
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
                            {recentResumes.map((r, i) => (
                              <motion.tr key={r.resume_id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 + i * 0.03 }}
                                className="border-b border-border/5 hover:bg-muted/5 transition-colors">
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-2.5">
                                    <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/15 flex items-center justify-center text-xs font-bold text-primary">
                                      {r.name.charAt(0)}
                                    </div>
                                    <span className="font-semibold text-foreground/90">{r.name}</span>
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-muted-foreground">{r.role || "—"}</td>
                                <td className="py-3 px-4 text-center"><ScoreBadge score={Math.round(r.ats_score)} /></td>
                                <td className="py-3 px-4 text-center text-muted-foreground">{r.skills_count}</td>
                                <td className="py-3 px-4 text-center"><StatusBadge status={r.status} /></td>
                                <td className="py-3 px-4 text-right">
                                  <Link to="/resume/$resumeId" params={{ resumeId: r.resume_id }}
                                    className="text-primary hover:underline font-semibold inline-flex items-center gap-1">
                                    View <ArrowUpRight className="h-3 w-3" />
                                  </Link>
                                </td>
                              </motion.tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* PERSONAL: MY ACTIVE JOBS                                    */}
              {/* ═══════════════════════════════════════════════════════════ */}
              {activeJobs.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.42 }}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Briefcase className="h-4 w-4 text-emerald-400" />
                      <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">My Active Jobs</h3>
                    </div>
                    <Link to="/jobs" className="text-[10px] text-primary font-semibold flex items-center gap-1 hover:underline">
                      Create New <ArrowRight className="h-3 w-3" />
                    </Link>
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
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-muted-foreground">{j.interviews} interviews</span>
                              <Link to="/jobs"
                                className="text-[10px] text-primary font-semibold flex items-center gap-1 hover:underline">
                                Details <ChevronRight className="h-3 w-3" />
                              </Link>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* PERSONAL: YOUR BULK SHORTLISTS                             */}
              {/* ═══════════════════════════════════════════════════════════ */}
              <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.44 }}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">Your Bulk Shortlists</h3>
                  </div>
                  <Link to="/bulk-shortlist" className="text-[10px] text-primary font-semibold flex items-center gap-1 hover:underline">
                    New Bulk Shortlist <Upload className="h-3 w-3" />
                  </Link>
                </div>
                {bulkJobs.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {bulkJobs.map((job, i) => {
                      const processed = job.total_processed + job.total_failed;
                      const isWorking = job.status === "pending" || job.status === "processing";
                      const progressPct = job.total_uploaded > 0 ? Math.min(100, Math.round((processed / job.total_uploaded) * 100)) : 0;
                      return (
                        <motion.div key={job.job_id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.46 + i * 0.04 }}>
                          <Card className="border-border/20 bg-gradient-to-b from-card/80 to-card/40 hover:border-primary/20 hover:shadow-lg transition-all group h-full flex flex-col justify-between">
                            <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
                              <div>
                                <div className="flex items-start justify-between gap-3 mb-2">
                                  <p className="text-sm font-bold text-foreground truncate flex-1" title={job.title || job.job_id}>
                                    {job.title || `Shortlist ${job.job_id.slice(0, 8)}`}
                                  </p>
                                  <StatusBadge status={job.status} />
                                </div>
                                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground/60 mb-3">
                                  <Clock className="h-3 w-3" />
                                  <span>{new Date(job.created_at).toLocaleString()}</span>
                                </div>
                                <div className="space-y-2">
                                  <div className="flex justify-between text-[10px]">
                                    <span className="text-muted-foreground">Total Candidates</span>
                                    <span className="font-bold text-foreground">{job.total_uploaded}</span>
                                  </div>
                                  {isWorking && (
                                    <div className="space-y-1 mt-1">
                                      <div className="flex justify-between text-[9px] text-muted-foreground/60 font-mono">
                                        <span>Progress ({processed}/{job.total_uploaded})</span>
                                        <span>{progressPct}%</span>
                                      </div>
                                      <div className="h-1.5 rounded-full bg-muted/10 overflow-hidden">
                                        <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progressPct}%` }} />
                                      </div>
                                    </div>
                                  )}
                                  {job.jd_text && (
                                    <div className="text-[10px] text-muted-foreground/80 line-clamp-2 bg-muted/5 border border-border/5 p-2 rounded-lg mt-2 font-mono">
                                      <span className="font-bold">JD:</span> {job.jd_text}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="flex gap-2 pt-2 mt-auto">
                                <button
                                  type="button"
                                  onClick={() => navigate({ to: "/bulk-shortlist" as string, search: { jobId: job.job_id } as any })}
                                  className="flex-1 py-2 rounded-lg bg-card border border-border/10 text-xs font-bold text-foreground hover:bg-muted/10 hover:border-primary/20 transition-all flex items-center justify-center gap-1"
                                >
                                  View Results
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedJobForRerank(job);
                                    setNewJdText(job.jd_text || "");
                                    setRerankDialogOpen(true);
                                  }}
                                  disabled={isWorking}
                                  className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  <Filter className="h-3 w-3" /> Filter
                                </button>
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      );
                    })}
                  </div>
                ) : (
                  <Card className="border-border/10 bg-card/20 border-dashed py-8 flex flex-col items-center justify-center text-center">
                    <Users className="h-8 w-8 text-muted-foreground/30 mb-2" />
                    <p className="text-xs text-muted-foreground font-semibold">No bulk shortlist runs yet</p>
                    <p className="text-[10px] text-muted-foreground/50 max-w-xs mt-1">Upload candidate resumes in batch format (CSV, Excel) to shortlist and rank pools.</p>
                    <Link to="/bulk-shortlist" className="mt-4 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-all">
                      Start Bulk Shortlist
                    </Link>
                  </Card>
                )}
              </motion.div>

              {/* Rerank Job Filter Dialog */}
              <Dialog open={rerankDialogOpen} onOpenChange={setRerankDialogOpen}>
                <DialogContent className="sm:max-w-[500px] border-border/20 bg-card/95 backdrop-blur-xl text-foreground">
                  <DialogHeader>
                    <DialogTitle className="text-base font-extrabold flex items-center gap-2">
                      <Filter className="h-4 w-4 text-primary" />
                      Apply Job Filter
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      Paste or modify the Job Description below to evaluate and re-rank this shortlist pool. A background task will be spawned.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleRerankSubmit} className="space-y-4 pt-2">
                    <div className="space-y-2">
                      <Label htmlFor="new-jd" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Job Description</Label>
                      <Textarea
                        id="new-jd"
                        value={newJdText}
                        onChange={(e) => setNewJdText(e.target.value)}
                        placeholder="Paste job description details, required skills, experience parameters..."
                        rows={8}
                        className="w-full text-xs bg-muted/20 border-border/10 rounded-xl focus:border-primary/30"
                        required
                      />
                    </div>
                    <div className="flex justify-end gap-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setRerankDialogOpen(false)}
                        className="text-xs"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={submittingRerank}
                        className="text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        {submittingRerank ? "Submitting..." : "Apply & Rerank"}
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* PERSONAL: ANALYTICS CHARTS                                 */}
              {/* ═══════════════════════════════════════════════════════════ */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Hiring Funnel */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.46 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Hiring Funnel Progression</CardTitle>
                      <CardDescription className="text-[10px] text-muted-foreground/60">Candidate volumes at each stage</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                      {funnelData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                          <AreaChart data={funnelData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                            <defs>
                              <linearGradient id="funnelColor" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="oklch(0.65 0.22 280)" stopOpacity={0.4} />
                                <stop offset="95%" stopColor="oklch(0.65 0.22 280)" stopOpacity={0.01} />
                              </linearGradient>
                            </defs>
                            <XAxis dataKey="stage" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} />
                            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} />
                            <Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", boxShadow: "0 10px 30px rgba(0,0,0,0.2)", fontSize: "11px" }} />
                            <Area type="monotone" dataKey="count" stroke="oklch(0.65 0.22 280)" strokeWidth={2} fillOpacity={1} fill="url(#funnelColor)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-[260px] flex flex-col items-center justify-center text-muted-foreground/50 text-sm gap-2">
                          <Activity className="h-8 w-8 text-muted-foreground/20" /><span>Upload resumes to generate pipeline</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
                {/* Skills Matrix */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Skills Inventory Matrix</CardTitle>
                      <CardDescription className="text-[10px] text-muted-foreground/60">Top skills across your candidates</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                      {skillsData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                          <BarChart data={skillsData} layout="vertical" margin={{ left: -10, right: 10 }}>
                            <defs>
                              <linearGradient id="skillsGrad" x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="oklch(0.62 0.22 150)" stopOpacity={0.8} />
                                <stop offset="100%" stopColor="oklch(0.6 0.12 185)" stopOpacity={0.8} />
                              </linearGradient>
                            </defs>
                            <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} />
                            <YAxis dataKey="skill" type="category" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} width={90} />
                            <Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} />
                            <Bar dataKey="count" fill="url(#skillsGrad)" radius={[0, 6, 6, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-[260px] flex flex-col items-center justify-center text-muted-foreground/50 text-sm gap-2">
                          <Award className="h-8 w-8 text-muted-foreground/20" /><span>Upload resumes to see skills</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              </div>

              {/* Experience, Education, Activity Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Experience Donut */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.54 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md h-full">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Experience Ranges</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6 flex-1 flex flex-col justify-center">
                      {expData.some((d) => d.count > 0) ? (
                        <div className="relative w-full h-[200px] flex items-center justify-center">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={expData} dataKey="count" nameKey="range" cx="50%" cy="50%" outerRadius={75} innerRadius={50} strokeWidth={3} stroke="oklch(var(--card))">
                                {expData.map((_e, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                              </Pie>
                              <Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="absolute text-center select-none">
                            <span className="text-xl font-black text-foreground">{totalExperienceCandidates}</span>
                            <p className="text-[9px] text-muted-foreground font-semibold uppercase tracking-wider">Profiles</p>
                          </div>
                        </div>
                      ) : (
                        <div className="h-[200px] flex flex-col items-center justify-center text-muted-foreground/50 text-xs gap-1.5">
                          <Clock className="h-6 w-6 text-muted-foreground/20" /><span>No data yet</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
                {/* Education Donut */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.58 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md h-full">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Education Levels</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6 flex-1 flex flex-col justify-center">
                      {eduData.some((d) => d.count > 0) ? (
                        <div className="relative w-full h-[200px] flex items-center justify-center">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={eduData} dataKey="count" nameKey="level" cx="50%" cy="50%" outerRadius={75} innerRadius={50} strokeWidth={3} stroke="oklch(var(--card))">
                                {eduData.map((_e, i) => <Cell key={i} fill={CHART_COLORS[(i + 3) % CHART_COLORS.length]} />)}
                              </Pie>
                              <Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="absolute text-center select-none">
                            <span className="text-xl font-black text-foreground">{totalEducationDegrees}</span>
                            <p className="text-[9px] text-muted-foreground font-semibold uppercase tracking-wider">Degrees</p>
                          </div>
                        </div>
                      ) : (
                        <div className="h-[200px] flex flex-col items-center justify-center text-muted-foreground/50 text-xs gap-1.5">
                          <GraduationCap className="h-6 w-6 text-muted-foreground/20" /><span>No data yet</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
                {/* Recent Activity */}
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
            /* ═══════════════════════════════════════════════════════════════ */
            /* UNIVERSAL DASHBOARD                                            */
            /* ═══════════════════════════════════════════════════════════════ */
            <motion.div key="universal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-8">
              {/* ═══════════════════════════════════════════════════════════ */}
              {/* UNIVERSAL: KPI CARDS                                       */}
              {/* ═══════════════════════════════════════════════════════════ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon={Users} label="Total Candidates" value={d.total_candidates} trend={`↑ ${d.total_candidates} in pool`} subtitle="All candidates organization-wide" color="oklch(0.65 0.22 280)" delay={0.06} />
                <StatCard icon={Briefcase} label="Open Jobs" value={d.total_jobs} trend={`↑ ${d.total_jobs} active`} subtitle="Active job specifications" color="oklch(0.62 0.22 150)" delay={0.1} />
                <StatCard icon={BarChart3} label="Average ATS Score" value={d.average_ats_score > 0 ? `${d.average_ats_score}%` : "—"} subtitle="Across all resumes" color="oklch(0.72 0.17 70)" delay={0.14}
                  customGauge={d.average_ats_score > 0 ? <RadialScoreRing score={d.average_ats_score} size={70} /> : undefined} />
                <StatCard icon={Target} label="AI Matches" value={d.total_matches} subtitle="Total ranking operations" color="oklch(0.55 0.22 25)" delay={0.18} />
                <StatCard icon={Calendar} label="Interviews" value={d.total_interviews} subtitle="Total interview sessions" color="oklch(0.6 0.12 185)" delay={0.22} />
                <StatCard icon={Zap} label="Hiring Rate" value={d.hiring_rate > 0 ? `${d.hiring_rate}%` : "—"} subtitle="Interview-to-candidate ratio" color="oklch(0.83 0.19 84)" delay={0.26} />
                <StatCard icon={Search} label="ATS Checks" value={d.total_ats_checks} subtitle="Resume compatibility checks" color="oklch(0.77 0.19 70)" delay={0.3} />
                <StatCard icon={Activity} label="Conversion Rate" value={d.interview_conversion > 0 ? `${d.interview_conversion}%` : "—"} subtitle="Analysis-to-interview" color="oklch(0.65 0.22 280)" delay={0.34} />
              </div>

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* UNIVERSAL: HIRING PIPELINE + UPLOAD TREND                   */}
              {/* ═══════════════════════════════════════════════════════════ */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Interactive Hiring Funnel */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.36 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Hiring Pipeline Funnel</CardTitle>
                      <CardDescription className="text-[10px] text-muted-foreground/60">Organization-wide candidate flow</CardDescription>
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
                                  <motion.div className="h-full rounded-full"
                                    style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}
                                    initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                                    transition={{ delay: 0.4 + i * 0.06, duration: 0.8, ease: "easeOut" }} />
                                </div>
                                {i < funnelData.length - 1 && (
                                  <div className="flex justify-center py-1">
                                    <ChevronRight className="h-3 w-3 text-muted-foreground/30 rotate-90" />
                                  </div>
                                )}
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
                {/* Upload Trend */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Resume Upload Trend</CardTitle>
                      <CardDescription className="text-[10px] text-muted-foreground/60">Last 14 days upload activity</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                      {uploadTrend.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                          <AreaChart data={uploadTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                            <defs>
                              <linearGradient id="uploadGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="oklch(0.62 0.22 150)" stopOpacity={0.4} />
                                <stop offset="95%" stopColor="oklch(0.62 0.22 150)" stopOpacity={0.01} />
                              </linearGradient>
                            </defs>
                            <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 9, fill: "oklch(var(--muted-foreground))" }} />
                            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} allowDecimals={false} />
                            <Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} />
                            <Area type="monotone" dataKey="count" stroke="oklch(0.62 0.22 150)" strokeWidth={2} fillOpacity={1} fill="url(#uploadGrad)" />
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

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* UNIVERSAL: SKILL INTELLIGENCE + ANALYTICS                   */}
              {/* ═══════════════════════════════════════════════════════════ */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Skills Distribution */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.44 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Organization Skill Intelligence</CardTitle>
                      <CardDescription className="text-[10px] text-muted-foreground/60">Top skills across all candidates</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                      {skillsData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                          <BarChart data={skillsData} layout="vertical" margin={{ left: -10, right: 10 }}>
                            <defs>
                              <linearGradient id="skillsGradU" x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="oklch(0.62 0.22 150)" stopOpacity={0.8} />
                                <stop offset="100%" stopColor="oklch(0.6 0.12 185)" stopOpacity={0.8} />
                              </linearGradient>
                            </defs>
                            <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} />
                            <YAxis dataKey="skill" type="category" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "oklch(var(--muted-foreground))" }} width={90} />
                            <Tooltip contentStyle={{ background: "oklch(var(--card) / 0.95)", border: "1px solid oklch(var(--border) / 0.4)", borderRadius: "12px", fontSize: "11px" }} />
                            <Bar dataKey="count" fill="url(#skillsGradU)" radius={[0, 6, 6, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-[260px] flex flex-col items-center justify-center text-muted-foreground/50 text-sm gap-2">
                          <Award className="h-8 w-8 text-muted-foreground/20" /><span>No skill data</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
                {/* Experience + Education Side by Side */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.48 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Candidate Analytics</CardTitle>
                      <CardDescription className="text-[10px] text-muted-foreground/60">Experience & education breakdown</CardDescription>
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

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* UNIVERSAL: RECRUITER LEADERBOARD                            */}
              {/* ═══════════════════════════════════════════════════════════ */}
              {leaderboard.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.52 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <div className="flex items-center gap-2">
                        <Crown className="h-4 w-4 text-amber-400" />
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Recruiter Performance</CardTitle>
                      </div>
                      <CardDescription className="text-[10px] text-muted-foreground/60">Team leaderboard based on activity</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-border/10">
                              <th className="text-left py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">#</th>
                              <th className="text-left py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Recruiter</th>
                              <th className="text-center py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Reviewed</th>
                              <th className="text-center py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Interviews</th>
                              <th className="text-center py-3 px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Avg Score</th>
                            </tr>
                          </thead>
                          <tbody>
                            {leaderboard.map((r, i) => (
                              <motion.tr key={r.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.54 + i * 0.04 }}
                                className="border-b border-border/5 hover:bg-muted/5 transition-colors">
                                <td className="py-3 px-4">
                                  {i === 0 ? <Crown className="h-4 w-4 text-amber-400" /> : <span className="text-muted-foreground font-mono">{i + 1}</span>}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-2.5">
                                    <div className="h-7 w-7 rounded-lg bg-primary/10 border border-primary/15 flex items-center justify-center text-[10px] font-bold text-primary">{r.name.charAt(0)}</div>
                                    <span className="font-semibold text-foreground/90">{r.name}</span>
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-center font-semibold text-foreground">{r.reviewed}</td>
                                <td className="py-3 px-4 text-center text-muted-foreground">{r.interviews}</td>
                                <td className="py-3 px-4 text-center"><ScoreBadge score={Math.round(r.avg_score)} /></td>
                              </motion.tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* UNIVERSAL: TOP HIRING JOBS                                  */}
              {/* ═══════════════════════════════════════════════════════════ */}
              {activeJobs.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.56 }}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Briefcase className="h-4 w-4 text-emerald-400" />
                      <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">Top Hiring Jobs</h3>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {activeJobs.slice(0, 4).map((j, i) => (
                      <motion.div key={j.job_id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.58 + i * 0.04 }}>
                        <Card className="border-border/20 bg-gradient-to-b from-card/80 to-card/40 hover:border-emerald-500/20 hover:shadow-lg transition-all h-full">
                          <CardContent className="p-5">
                            <p className="text-sm font-bold text-foreground truncate mb-1">{j.role}</p>
                            {j.company && <p className="text-[10px] text-muted-foreground mb-3">{j.company}</p>}
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-muted-foreground">Applicants</span>
                                <span className="font-bold text-foreground">{j.candidates}</span>
                              </div>
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-muted-foreground">Top Match</span>
                                <span className="font-bold text-foreground">{j.top_match > 0 ? `${j.top_match}%` : "—"}</span>
                              </div>
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-muted-foreground">Interviews</span>
                                <span className="font-bold text-foreground">{j.interviews}</span>
                              </div>
                              {/* Progress bar */}
                              <div className="h-1.5 rounded-full bg-muted/10 overflow-hidden mt-1">
                                <motion.div className="h-full rounded-full bg-emerald-500/70"
                                  initial={{ width: 0 }} animate={{ width: `${Math.min((j.candidates / Math.max(d.total_candidates, 1)) * 100, 100)}%` }}
                                  transition={{ delay: 0.6 + i * 0.04, duration: 0.8 }} />
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* UNIVERSAL: AI INSIGHTS                                      */}
              {/* ═══════════════════════════════════════════════════════════ */}
              {aiInsights.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
                  <div className="flex items-center gap-2 mb-4">
                    <Lightbulb className="h-4 w-4 text-amber-400" />
                    <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">AI-Generated Insights</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {aiInsights.map((insight, i) => {
                      const insightStyles: Record<string, { icon: React.ElementType; border: string; bg: string; iconColor: string }> = {
                        trend: { icon: TrendingUp, border: "border-blue-500/20", bg: "from-blue-500/5", iconColor: "text-blue-400" },
                        success: { icon: CheckCircle, border: "border-emerald-500/20", bg: "from-emerald-500/5", iconColor: "text-emerald-400" },
                        warning: { icon: AlertTriangle, border: "border-amber-500/20", bg: "from-amber-500/5", iconColor: "text-amber-400" },
                        info: { icon: Sparkles, border: "border-purple-500/20", bg: "from-purple-500/5", iconColor: "text-purple-400" },
                      };
                      const s = insightStyles[insight.insight_type] || insightStyles.info;
                      const InsightIcon = s.icon;
                      return (
                        <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.62 + i * 0.05 }}>
                          <Card className={`${s.border} bg-gradient-to-br ${s.bg} to-card/30 hover:shadow-md transition-all`}>
                            <CardContent className="p-5">
                              <div className="flex items-start gap-3">
                                <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 bg-card/60 border border-border/10`}>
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

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* UNIVERSAL: RECENT ACTIVITY + SYSTEM STATUS                  */}
              {/* ═══════════════════════════════════════════════════════════ */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Organization Activity */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.66 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md h-full flex flex-col">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Recent Organization Activity</CardTitle>
                      <CardDescription className="text-[10px] text-muted-foreground/60">Live feed across all recruiters</CardDescription>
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
                {/* System Status */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}>
                  <Card className="border-border/20 bg-gradient-to-b from-card to-card/50 shadow-md h-full flex flex-col">
                    <CardHeader className="pb-3 border-b border-border/10">
                      <div className="flex items-center gap-2">
                        <Server className="h-4 w-4 text-emerald-400" />
                        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-bold">System Health</CardTitle>
                      </div>
                      <CardDescription className="text-[10px] text-muted-foreground/60">Infrastructure service status</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-4 flex-1">
                      <div className="space-y-3">
                        {systemStatus.map((s, i) => {
                          const statusConfig: Record<string, { dot: string; label: string; bg: string }> = {
                            healthy: { dot: "bg-emerald-500", label: "Healthy", bg: "bg-emerald-500/5 border-emerald-500/15" },
                            warning: { dot: "bg-amber-500", label: "Warning", bg: "bg-amber-500/5 border-amber-500/15" },
                            offline: { dot: "bg-rose-500", label: "Offline", bg: "bg-rose-500/5 border-rose-500/15" },
                          };
                          const cfg = statusConfig[s.status] || statusConfig.healthy;
                          return (
                            <motion.div key={s.service} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.72 + i * 0.04 }}
                              className={`flex items-center justify-between p-3 rounded-xl border ${cfg.bg} transition-all`}>
                              <div className="flex items-center gap-3">
                                <Database className="h-4 w-4 text-muted-foreground/60" />
                                <span className="text-xs font-semibold text-foreground/80">{s.service}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`relative flex h-2 w-2`}>
                                  {s.status === "healthy" && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-50" />}
                                  <span className={`relative inline-flex rounded-full h-2 w-2 ${cfg.dot}`} />
                                </span>
                                <StatusBadge status={s.status} />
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
    </Layout>
  );
}
