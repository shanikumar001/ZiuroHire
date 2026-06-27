import { apiAnalyzeJob, apiRankCandidates } from "@/api/hiring";
import { Layout } from "@/components/Layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CandidateRanking } from "@/types/hiring";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Eye,
  Search,
  Sparkles,
  Star,
  Target,
  Users,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";

type PageState = "form" | "analyzing" | "results" | "error";

interface JobForm {
  title: string;
  company: string;
  location: string;
  experience: string;
  salary: string;
  type: string;
  requiredSkills: string;
  preferredSkills: string;
  responsibilities: string;
  education: string;
  notes: string;
}

const INITIAL_FORM: JobForm = {
  title: "", company: "", location: "", experience: "", salary: "",
  type: "Full-time", requiredSkills: "", preferredSkills: "",
  responsibilities: "", education: "", notes: "",
};

const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Freelance", "Internship", "Remote"];

export default function HireProfessionalsPage() {
  const [state, setState] = useState<PageState>("form");
  const [form, setForm] = useState<JobForm>(INITIAL_FORM);
  const [rankings, setRankings] = useState<CandidateRanking[]>([]);
  const [totalCandidates, setTotalCandidates] = useState(0);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const navigate = useNavigate();

  const updateField = (field: keyof JobForm, value: string) => setForm(prev => ({ ...prev, [field]: value }));

  const buildJdText = (): string => {
    const lines: string[] = [];
    if (form.title) lines.push(`Job Title: ${form.title}`);
    if (form.company) lines.push(`Company: ${form.company}`);
    if (form.location) lines.push(`Location: ${form.location}`);
    if (form.experience) lines.push(`Experience Required: ${form.experience}`);
    if (form.salary) lines.push(`Salary: ${form.salary}`);
    if (form.type) lines.push(`Employment Type: ${form.type}`);
    if (form.requiredSkills) lines.push(`Required Skills: ${form.requiredSkills}`);
    if (form.preferredSkills) lines.push(`Preferred Skills: ${form.preferredSkills}`);
    if (form.responsibilities) lines.push(`Responsibilities:\n${form.responsibilities}`);
    if (form.education) lines.push(`Education: ${form.education}`);
    if (form.notes) lines.push(`Additional Notes: ${form.notes}`);
    return lines.join("\n\n");
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) { toast.error("Job title is required."); return; }
    if (!form.requiredSkills.trim()) { toast.error("At least some required skills are needed."); return; }

    setState("analyzing");
    setErrorMsg("");
    try {
      // 1. Analyze job description
      const jdText = buildJdText();
      const jdRes = await apiAnalyzeJob(jdText);
      toast.success(`Job parsed: ${jdRes.job_data.role || form.title}`);

      // 2. Rank all stored candidates against this job
      const rankRes = await apiRankCandidates(jdRes.job_id);
      setRankings(rankRes.rankings || []);
      setTotalCandidates(rankRes.total_candidates || 0);
      setState("results");
      toast.success(`${rankRes.rankings?.length || 0} candidates ranked`);
    } catch (err: unknown) {
      setState("error");
      const msg = err instanceof Error ? err.message : "Failed to analyze";
      setErrorMsg(msg); toast.error(msg);
    }
  };

  const getMatchColor = (score: number) =>
    score >= 80 ? "text-emerald-500" : score >= 60 ? "text-amber-500" : "text-destructive";

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6 p-2">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-3 mb-1">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/20 flex items-center justify-center">
              <Briefcase className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display tracking-tight">Hire Professionals</h1>
              <p className="text-sm text-muted-foreground">Create a job posting and let ZiuroHire AI discover the best candidates</p>
            </div>
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          {state === "form" && (
            <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              {/* Core Details */}
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                <CardHeader className="pb-3"><CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2"><Briefcase className="h-3.5 w-3.5" />Job Details</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Job Title *</label>
                      <Input placeholder="e.g. Senior Full-Stack Engineer" value={form.title} onChange={e => updateField("title", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Company</label>
                      <Input placeholder="e.g. Acme Corp" value={form.company} onChange={e => updateField("company", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Location</label>
                      <Input placeholder="e.g. Remote / New York, NY" value={form.location} onChange={e => updateField("location", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Experience Required</label>
                      <Input placeholder="e.g. 3-5 years" value={form.experience} onChange={e => updateField("experience", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Salary Range</label>
                      <Input placeholder="e.g. $120k - $180k" value={form.salary} onChange={e => updateField("salary", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Employment Type</label>
                      <select className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                        value={form.type} onChange={e => updateField("type", e.target.value)}>
                        {EMPLOYMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Skills */}
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                <CardHeader className="pb-3"><CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2"><Star className="h-3.5 w-3.5" />Skills</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Required Skills * (comma-separated)</label>
                    <Input placeholder="e.g. React, TypeScript, Node.js, PostgreSQL" value={form.requiredSkills} onChange={e => updateField("requiredSkills", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Preferred Skills (comma-separated)</label>
                    <Input placeholder="e.g. AWS, Docker, GraphQL, CI/CD" value={form.preferredSkills} onChange={e => updateField("preferredSkills", e.target.value)} />
                  </div>
                </CardContent>
              </Card>

              {/* Description */}
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                <CardHeader className="pb-3"><CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2"><Target className="h-3.5 w-3.5" />Description</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Key Responsibilities</label>
                    <Textarea placeholder="Describe the key responsibilities for this role..." value={form.responsibilities} onChange={e => updateField("responsibilities", e.target.value)} className="min-h-[80px]" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Education Requirements</label>
                    <Input placeholder="e.g. BS in Computer Science or equivalent" value={form.education} onChange={e => updateField("education", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Additional Notes</label>
                    <Textarea placeholder="Any other details about the role..." value={form.notes} onChange={e => updateField("notes", e.target.value)} className="min-h-[60px]" />
                  </div>
                </CardContent>
              </Card>

              <Button onClick={handleSubmit} className="w-full h-12 text-base font-bold gap-2">
                <Search className="h-5 w-5" /> Find & Rank Candidates with AI
              </Button>
            </motion.div>
          )}

          {state === "analyzing" && (
            <motion.div key="analyzing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                <CardContent className="p-10">
                  <div className="flex flex-col items-center gap-6 text-center">
                    <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                      className="h-16 w-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                      <Sparkles className="h-7 w-7 text-blue-500" />
                    </motion.div>
                    <div>
                      <p className="text-lg font-semibold">AI is analyzing your job posting...</p>
                      <p className="text-sm text-muted-foreground mt-2">Parsing requirements → Searching candidate database → Ranking matches</p>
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
                  <p className="text-lg font-semibold text-destructive">Analysis Failed</p>
                  <p className="text-sm text-muted-foreground">{errorMsg}</p>
                  <Button onClick={() => setState("form")} variant="outline">Go Back</Button>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {state === "results" && (
            <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
              {/* Summary */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 text-blue-500" />
                  <span className="font-semibold">{rankings.length} Candidates Ranked</span>
                  <span className="text-sm text-muted-foreground">from {totalCandidates} total</span>
                </div>
                <Button size="sm" variant="outline" onClick={() => setState("form")}>
                  <Briefcase className="h-3.5 w-3.5 mr-1.5" /> New Search
                </Button>
              </div>

              {rankings.length === 0 ? (
                <Card className="border-border/40 bg-card/60">
                  <CardContent className="p-10 flex flex-col items-center gap-4 text-center">
                    <Users className="h-10 w-10 text-muted-foreground/40" />
                    <p className="text-lg font-semibold text-muted-foreground">No candidates found</p>
                    <p className="text-sm text-muted-foreground">Upload resumes first, then come back to match them against your job.</p>
                    <Button variant="outline" onClick={() => navigate({ to: "/resume/upload" as string })}>
                      <ArrowRight className="h-4 w-4 mr-2" /> Upload Resumes
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {rankings.map((candidate, idx) => {
                    const isExpanded = expandedCard === candidate.resume_id;
                    return (
                      <motion.div key={candidate.resume_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}>
                        <Card className="border-border/40 bg-card/60 hover:border-primary/20 transition-colors">
                          <CardContent className="p-5">
                            <div className="flex items-start gap-4">
                              {/* Rank badge */}
                              <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 text-sm font-bold ${idx === 0 ? "bg-amber-500/15 text-amber-500 border border-amber-500/30" :
                                  idx === 1 ? "bg-slate-400/15 text-slate-400 border border-slate-400/30" :
                                    idx === 2 ? "bg-orange-600/15 text-orange-600 border border-orange-600/30" :
                                      "bg-muted/40 text-muted-foreground border border-border/30"
                                }`}>#{candidate.rank || idx + 1}</div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-3 flex-wrap">
                                  <span className="font-bold text-foreground">{candidate.candidate_name || "Unknown"}</span>
                                  <span className={`text-sm font-bold ${getMatchColor(candidate.overall_score)}`}>{Math.round(candidate.overall_score)}% match</span>
                                  {candidate.factors && <Badge variant="outline" className="text-xs">Skill: {Math.round(candidate.factors.skill_match)}</Badge>}
                                </div>
                                <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{candidate.summary}</p>

                                {/* Expanded details */}
                                {isExpanded && (
                                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-3 space-y-2 border-t border-border/20 pt-3">
                                    {candidate.factors && (
                                      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                                        <span>Experience Match: {Math.round(candidate.factors.experience_match)}%</span>
                                        <span>Project Similarity: {Math.round(candidate.factors.project_similarity)}%</span>
                                        <span>Leadership: {Math.round(candidate.factors.leadership)}%</span>
                                        <span>AI Confidence: {Math.round(candidate.factors.ai_confidence)}%</span>
                                      </div>
                                    )}
                                    {candidate.verdict && <p className="text-xs text-muted-foreground">Verdict: {candidate.verdict}</p>}
                                    <div className="flex gap-2 mt-2">
                                      <Button size="sm" variant="outline" onClick={() => navigate({ to: `/resume/${candidate.resume_id}` as string })}>
                                        <Eye className="h-3 w-3 mr-1" /> View Resume
                                      </Button>
                                    </div>
                                  </motion.div>
                                )}
                              </div>

                              <Button size="sm" variant="ghost" onClick={() => setExpandedCard(isExpanded ? null : candidate.resume_id)}>
                                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
