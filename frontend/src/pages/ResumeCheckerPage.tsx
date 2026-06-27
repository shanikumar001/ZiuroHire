import { apiResumeCheck } from "@/api/hiring";
import { Layout } from "@/components/Layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import type { ResumeCheckResponse } from "@/types/hiring";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle,
  Download,
  FileText,
  Lightbulb,
  Sparkles,
  Target,
  TrendingUp,
  Upload,
  X,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

type PageState = "idle" | "uploading" | "processing" | "success" | "error";

function ScoreRing({ score, label, size = 140 }: { score: number; label: string; size?: number }) {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 80 ? "oklch(0.65 0.18 142)" : score >= 60 ? "oklch(0.72 0.17 70)" : score >= 40 ? "oklch(0.75 0.18 55)" : "oklch(0.55 0.22 25)";

  return (
    <div className="relative flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg className="w-full h-full -rotate-90" viewBox={`0 0 ${size} ${size}`}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="oklch(var(--muted))" strokeWidth="8" />
          <motion.circle
            cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.5, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold font-display" style={{ color }}>{Math.round(score)}</span>
        </div>
      </div>
      <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">{label}</span>
    </div>
  );
}

export default function ResumeCheckerPage() {
  const [state, setState] = useState<PageState>("idle");
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [jdText, setJdText] = useState("");
  const [result, setResult] = useState<ResumeCheckResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleUpload = useCallback(async (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    const allowed = ["pdf", "docx", "doc", "xlsx", "xls", "csv", "tsv", "json", "jsonl", "txt", "text", "md", "markdown", "html", "htm", "xml", "yaml", "yml", "png", "jpg", "jpeg", "webp", "bmp", "gif", "tiff"];
    if (!ext || !allowed.includes(ext)) {
      toast.error("Unsupported file type. Please upload a PDF, Word, Excel, CSV, JSON, TXT, or Image file."); return;
    }
    if (file.size > 500 * 1024 * 1024) {
      toast.error("File too large. Max 500MB."); return;
    }
    setSelectedFile(file);
    setState("uploading");
    setProgress(0);
    setErrorMsg("");
    const timer = setInterval(() => setProgress(p => p >= 30 ? (clearInterval(timer), 30) : p + 3), 120);
    try {
      setProgress(40); setState("processing");
      const res = await apiResumeCheck(file, jdText || undefined, pct => setProgress(40 + pct * 0.6));
      clearInterval(timer); setProgress(100); setState("success"); setResult(res);
      toast.success(`Resume analyzed! ATS Score: ${Math.round(res.ats_result?.score || 0)}/100`);
    } catch (err: unknown) {
      clearInterval(timer); setState("error");
      const msg = err instanceof Error ? err.message : "Analysis failed";
      setErrorMsg(msg); toast.error(msg);
    }
  }, [jdText]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0]; if (file) handleUpload(file);
  }, [handleUpload]);

  const reset = () => { setState("idle"); setProgress(0); setResult(null); setErrorMsg(""); setSelectedFile(null); };

  const handleDownloadReport = () => {
    if (!result) return;
    const r = result;
    const lines: string[] = [
      "═══ ZiuroHire AI RESUME ANALYSIS REPORT ═══", "",
      `Candidate: ${r.resume_data.name || "Unknown"}`,
      `Email: ${r.resume_data.email || "N/A"}`,
      `Experience: ${r.resume_data.total_experience_years ?? "N/A"} years`, "",
      `── ATS Score: ${Math.round(r.ats_result?.score || 0)}/100 ──`,
      `Quality: ${r.ats_result?.resume_quality || "N/A"}`,
      `Completeness: ${r.ats_result?.resume_completeness || "N/A"}`, "",
    ];
    if (r.summary) {
      lines.push("── Summary ──", r.summary.professional_summary || "", "");
      if (r.summary.strengths?.length) lines.push("Strengths:", ...r.summary.strengths.map(s => `  • ${s}`), "");
      if (r.summary.weaknesses?.length) lines.push("Weaknesses:", ...r.summary.weaknesses.map(w => `  • ${w}`), "");
    }
    if (r.ats_result?.missing_keywords?.length) lines.push("Missing Keywords:", r.ats_result.missing_keywords.join(", "), "");
    if (r.ats_result?.suggestions?.length) lines.push("Suggestions:", ...r.ats_result.suggestions.map(s => `  • ${s}`), "");
    if (r.skill_gap) {
      lines.push(`── Skill Gap (Match: ${r.skill_gap.match_percentage}%) ──`);
      if (r.skill_gap.matched_skills?.length) lines.push("Matched:", r.skill_gap.matched_skills.join(", "));
      if (r.skill_gap.missing_skills?.length) lines.push("Missing:", r.skill_gap.missing_skills.join(", "));
      if (r.skill_gap.learning_roadmap?.length) lines.push("", "Learning Roadmap:", ...r.skill_gap.learning_roadmap.map(l => `  ${l}`));
      lines.push("");
    }
    if (r.recommendation) {
      lines.push(`── Hiring Verdict: ${r.recommendation.verdict} (${Math.round(r.recommendation.confidence * 100)}%) ──`);
      lines.push(r.recommendation.reasoning || "", "");
    }
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `resume-report-${r.resume_data.name?.replace(/\s+/g, "-") || "candidate"}.txt`;
    a.click(); URL.revokeObjectURL(a.href);
    toast.success("Report downloaded!");
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6 p-2">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-3 mb-1">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center">
              <Target className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display tracking-tight">AI Resume Checker</h1>
              <p className="text-sm text-muted-foreground">Upload your resume for comprehensive AI analysis, ATS scoring, and career guidance</p>
            </div>
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          {state === "idle" && (
            <motion.div key="form" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              {/* JD Input (Optional) */}
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5" /> Job Description (Optional — for match analysis)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder="Paste a job description here to compare your resume against it. ZiuroHire AI will calculate your match score, identify missing skills, and generate a career roadmap..."
                    value={jdText} onChange={e => setJdText(e.target.value)}
                    className="min-h-[100px] resize-y text-sm bg-background/50 border-border/30"
                  />
                </CardContent>
              </Card>

              {/* Upload Zone */}
              <label
                htmlFor="checker-file"
                className={`relative cursor-pointer block rounded-2xl border-2 border-dashed transition-all duration-300 p-12 text-center ${dragOver ? "border-primary bg-primary/5 scale-[1.01]" : "border-border/50 hover:border-primary/40 hover:bg-muted/20"
                  }`}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
              >
                <div className="flex flex-col items-center gap-4">
                  <div className="h-16 w-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                    <Upload className="h-7 w-7 text-primary" />
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-foreground">Drop your resume here</p>
                    <p className="text-sm text-muted-foreground mt-1">Any file type (PDF, Word, Excel, CSV, JSON, TXT, Images) accepted (max 500MB)</p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <Badge variant="outline" className="text-xs border-primary/30 text-primary"><FileText className="h-3 w-3 mr-1" />PDF / Word</Badge>
                    <Badge variant="outline" className="text-xs border-primary/30 text-primary"><FileText className="h-3 w-3 mr-1" />CSV / JSON</Badge>
                    <Badge variant="outline" className="text-xs border-primary/30 text-primary"><FileText className="h-3 w-3 mr-1" />XLSX / TXT</Badge>
                  </div>
                  <Button variant="outline" className="mt-2 border-primary/30 text-primary hover:bg-primary/10"
                    onClick={e => { e.preventDefault(); e.stopPropagation(); document.getElementById("checker-file")?.click(); }}>
                    <Upload className="h-4 w-4 mr-2" /> Select Resume
                  </Button>
                </div>
                <input id="checker-file" type="file" accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.tsv,.json,.jsonl,.txt,.text,.md,.markdown,.html,.htm,.xml,.yaml,.yml,.png,.jpg,.jpeg,.webp,.bmp,.gif,.tiff" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f); }} />
              </label>
            </motion.div>
          )}

          {(state === "uploading" || state === "processing") && (
            <motion.div key="progress" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                <CardContent className="p-8">
                  <div className="flex flex-col items-center gap-6 text-center">
                    <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                      className="h-14 w-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                      <Sparkles className="h-6 w-6 text-primary" />
                    </motion.div>
                    <div>
                      <p className="text-lg font-semibold">{state === "uploading" ? "Uploading..." : "AI is analyzing your resume..."}</p>
                      <p className="text-sm text-muted-foreground mt-1">{selectedFile?.name}</p>
                      {state === "processing" && (
                        <p className="text-xs text-primary/80 mt-2">Running ATS check, generating summary, detecting skills{jdText ? ", comparing with job description" : ""}...</p>
                      )}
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
            <motion.div key="error" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Card className="border-destructive/30 bg-destructive/5">
                <CardContent className="p-8">
                  <div className="flex flex-col items-center gap-4 text-center">
                    <div className="h-14 w-14 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center">
                      <AlertCircle className="h-6 w-6 text-destructive" />
                    </div>
                    <p className="text-lg font-semibold text-destructive">Analysis Failed</p>
                    <p className="text-sm text-muted-foreground">{errorMsg}</p>
                    <Button onClick={reset} variant="outline">Try Again</Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {state === "success" && result && (
            <motion.div key="results" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
              {/* Action Bar */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-5 w-5 text-emerald-500" />
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">Analysis complete for {result.resume_data.name || "Candidate"}</span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={handleDownloadReport}><Download className="h-3.5 w-3.5 mr-1.5" />Download Report</Button>
                  <Button size="sm" variant="outline" onClick={reset}><Upload className="h-3.5 w-3.5 mr-1.5" />Check Another</Button>
                </div>
              </div>

              {/* Score Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="border-border/40 bg-card/60 flex flex-col items-center p-5">
                  <ScoreRing score={result.ats_result?.score || 0} label="ATS Score" size={110} />
                </Card>
                {result.skill_gap && (
                  <Card className="border-border/40 bg-card/60 flex flex-col items-center p-5">
                    <ScoreRing score={result.skill_gap.match_percentage || 0} label="Job Match" size={110} />
                  </Card>
                )}
                <Card className="border-border/40 bg-card/60 p-5 flex flex-col items-center justify-center text-center">
                  <div className="text-3xl font-bold font-display text-foreground">{result.resume_data.skills?.length || 0}</div>
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold mt-1">Skills Detected</span>
                </Card>
                <Card className="border-border/40 bg-card/60 p-5 flex flex-col items-center justify-center text-center">
                  <div className="text-3xl font-bold font-display text-foreground">{result.resume_data.total_experience_years ?? 0}</div>
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold mt-1">Years Exp.</span>
                </Card>
              </div>

              {/* Quality & Completeness */}
              {result.ats_result && (
                <Card className="border-border/40 bg-card/60">
                  <CardContent className="p-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div><span className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Resume Quality</span><p className="text-sm mt-1 font-medium">{result.ats_result.resume_quality}</p></div>
                      <div><span className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Completeness</span><p className="text-sm mt-1 font-medium">{result.ats_result.resume_completeness}</p></div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Summary */}
              {result.summary && (
                <Card className="border-border/40 bg-card/60">
                  <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2"><Sparkles className="h-3.5 w-3.5" />AI Summary</CardTitle></CardHeader>
                  <CardContent><p className="text-sm leading-relaxed text-foreground/90">{result.summary.professional_summary}</p></CardContent>
                </Card>
              )}

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {result.summary?.strengths && result.summary.strengths.length > 0 && (
                  <Card className="border-emerald-500/20 bg-emerald-500/[0.02]">
                    <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-emerald-500 flex items-center gap-1.5"><TrendingUp className="h-3 w-3" />Strengths</CardTitle></CardHeader>
                    <CardContent><ul className="space-y-1.5">{result.summary.strengths.map((s, i) => (
                      <li key={i} className="text-xs text-foreground/80 flex items-start gap-1.5"><CheckCircle className="h-3 w-3 text-emerald-500 mt-0.5 shrink-0" />{s}</li>
                    ))}</ul></CardContent>
                  </Card>
                )}
                {result.summary?.weaknesses && result.summary.weaknesses.length > 0 && (
                  <Card className="border-amber-500/20 bg-amber-500/[0.02]">
                    <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-amber-500 flex items-center gap-1.5"><AlertTriangle className="h-3 w-3" />Weaknesses</CardTitle></CardHeader>
                    <CardContent><ul className="space-y-1.5">{result.summary.weaknesses.map((w, i) => (
                      <li key={i} className="text-xs text-foreground/80 flex items-start gap-1.5"><X className="h-3 w-3 text-amber-500 mt-0.5 shrink-0" />{w}</li>
                    ))}</ul></CardContent>
                  </Card>
                )}
              </div>

              {/* Missing Keywords & Suggestions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {result.ats_result?.missing_keywords && result.ats_result.missing_keywords.length > 0 && (
                  <Card className="border-amber-500/20 bg-amber-500/[0.02]">
                    <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-amber-500 flex items-center gap-1.5"><AlertTriangle className="h-3 w-3" />Missing Keywords</CardTitle></CardHeader>
                    <CardContent><div className="flex flex-wrap gap-1.5">{result.ats_result.missing_keywords.map((k, i) => (
                      <Badge key={i} variant="outline" className="border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs">{k}</Badge>
                    ))}</div></CardContent>
                  </Card>
                )}
                {result.ats_result?.formatting_issues && result.ats_result.formatting_issues.length > 0 && (
                  <Card className="border-destructive/20 bg-destructive/[0.02]">
                    <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-destructive flex items-center gap-1.5"><AlertTriangle className="h-3 w-3" />Formatting Issues</CardTitle></CardHeader>
                    <CardContent><ul className="space-y-1.5">{result.ats_result.formatting_issues.map((f, i) => (
                      <li key={i} className="text-xs text-foreground/70 flex items-start gap-1.5"><span className="text-destructive">•</span>{f}</li>
                    ))}</ul></CardContent>
                  </Card>
                )}
              </div>

              {/* Suggestions */}
              {result.ats_result?.suggestions && result.ats_result.suggestions.length > 0 && (
                <Card className="border-primary/20 bg-primary/[0.02]">
                  <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-primary flex items-center gap-1.5"><Lightbulb className="h-3 w-3" />Improvement Suggestions</CardTitle></CardHeader>
                  <CardContent><ul className="space-y-2">{result.ats_result.suggestions.map((s, i) => (
                    <li key={i} className="text-sm text-foreground/80 flex items-start gap-2"><CheckCircle className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />{s}</li>
                  ))}</ul></CardContent>
                </Card>
              )}

              {/* Skill Gap Analysis (if JD was provided) */}
              {result.skill_gap && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 px-1"><div className="h-1.5 w-1.5 rounded-full bg-primary" /><h2 className="text-xs uppercase tracking-widest font-extrabold text-muted-foreground/70">Job Match Analysis</h2></div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {result.skill_gap.matched_skills && result.skill_gap.matched_skills.length > 0 && (
                      <Card className="border-emerald-500/20 bg-emerald-500/[0.02]">
                        <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-emerald-500 flex items-center gap-1.5"><CheckCircle className="h-3 w-3" />Matched Skills ({result.skill_gap.matched_skills.length})</CardTitle></CardHeader>
                        <CardContent><div className="flex flex-wrap gap-1.5">{result.skill_gap.matched_skills.map((s, i) => (
                          <Badge key={i} variant="secondary" className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">{s}</Badge>
                        ))}</div></CardContent>
                      </Card>
                    )}
                    {result.skill_gap.missing_skills && result.skill_gap.missing_skills.length > 0 && (
                      <Card className="border-destructive/20 bg-destructive/[0.02]">
                        <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-destructive flex items-center gap-1.5"><X className="h-3 w-3" />Missing Skills ({result.skill_gap.missing_skills.length})</CardTitle></CardHeader>
                        <CardContent><div className="flex flex-wrap gap-1.5">{result.skill_gap.missing_skills.map((s, i) => (
                          <Badge key={i} variant="outline" className="text-xs border-destructive/30 text-destructive">{s}</Badge>
                        ))}</div></CardContent>
                      </Card>
                    )}
                  </div>
                  {result.skill_gap.learning_roadmap && result.skill_gap.learning_roadmap.length > 0 && (
                    <Card className="border-primary/20 bg-primary/[0.02]">
                      <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-primary flex items-center gap-1.5"><BookOpen className="h-3 w-3" />Learning Roadmap</CardTitle></CardHeader>
                      <CardContent><ol className="space-y-2">{result.skill_gap.learning_roadmap.map((l, i) => (
                        <li key={i} className="text-sm text-foreground/80 flex items-start gap-2"><span className="text-primary font-bold text-xs mt-0.5">{i + 1}.</span>{l}</li>
                      ))}</ol></CardContent>
                    </Card>
                  )}
                </div>
              )}

              {/* Hiring Verdict */}
              {result.recommendation && (
                <Card className={`border-${result.recommendation.verdict === "Strong Hire" || result.recommendation.verdict === "Hire" ? "emerald-500" : "amber-500"}/20`}>
                  <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5"><Award className="h-3.5 w-3.5" />AI Hiring Verdict</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Badge className="text-sm px-3 py-1">{result.recommendation.verdict}</Badge>
                      <span className="text-sm text-muted-foreground">Confidence: {Math.round(result.recommendation.confidence * 100)}%</span>
                    </div>
                    <p className="text-sm text-foreground/80">{result.recommendation.reasoning}</p>
                    {result.recommendation.key_strengths?.length > 0 && (
                      <div><span className="text-xs font-bold text-muted-foreground">Key Strengths:</span>
                        <div className="flex flex-wrap gap-1.5 mt-1">{result.recommendation.key_strengths.map((s, i) => (
                          <Badge key={i} variant="secondary" className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">{s}</Badge>
                        ))}</div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Skills Preview */}
              <Card className="border-border/40 bg-card/60">
                <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2"><Zap className="h-3.5 w-3.5" />Detected Skills ({result.resume_data.skills?.length || 0})</CardTitle></CardHeader>
                <CardContent><div className="flex flex-wrap gap-1.5">{(result.resume_data.skills || []).slice(0, 20).map((s, i) => (
                  <Badge key={i} variant="secondary" className="text-xs bg-primary/10 text-primary border-primary/20">{typeof s === "string" ? s : s.name}</Badge>
                ))}{(result.resume_data.skills?.length || 0) > 20 && <Badge variant="outline" className="text-xs">+{result.resume_data.skills.length - 20} more</Badge>}</div></CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
