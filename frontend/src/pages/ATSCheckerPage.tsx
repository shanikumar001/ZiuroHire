import { apiCheckATS, apiListJobs, apiListResumes } from "@/api/hiring";
import { Layout } from "@/components/Layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ATSResult, JobListItem, ResumeListItem } from "@/types/hiring";
import {
  AlertTriangle,
  CheckCircle,
  Lightbulb,
  Sparkles,
  Target,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

function ScoreRing({ score }: { score: number }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color =
    score >= 80
      ? "oklch(0.65 0.18 142)"
      : score >= 60
        ? "oklch(0.72 0.17 70)"
        : score >= 40
          ? "oklch(0.75 0.18 55)"
          : "oklch(0.55 0.22 25)";

  return (
    <div className="relative w-36 h-36">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="oklch(var(--muted))"
          strokeWidth="8"
        />
        <motion.circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.5, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold font-display" style={{ color }}>
          {Math.round(score)}
        </span>
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
          ATS Score
        </span>
      </div>
    </div>
  );
}

export default function ATSCheckerPage() {
  const [resumes, setResumes] = useState<ResumeListItem[]>([]);
  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [selectedResume, setSelectedResume] = useState("");
  const [selectedJob, setSelectedJob] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ATSResult | null>(null);

  useEffect(() => {
    apiListResumes(true).then((r) => setResumes(r.resumes));
    apiListJobs().then((r) => setJobs(r.jobs));
  }, []);

  const handleCheck = async () => {
    if (!selectedResume) {
      toast.error("Select a resume");
      return;
    }
    setLoading(true);
    try {
      const res = await apiCheckATS(selectedResume, selectedJob || undefined);
      setResult(res.ats_result);
      toast.success(`ATS Score: ${Math.round(res.ats_result.score)}/100`);
    } catch {
      toast.error("ATS check failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-6 p-2">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-2xl font-bold font-display tracking-tight">
            ATS Compatibility Checker
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Check resume against ATS systems
          </p>
        </motion.div>

        <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Resume *
                </label>
                <Select
                  value={selectedResume}
                  onValueChange={setSelectedResume}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select resume" />
                  </SelectTrigger>
                  <SelectContent>
                    {resumes.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name || r.filename || r.id.slice(0, 8)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Job (optional)
                </label>
                <Select value={selectedJob} onValueChange={setSelectedJob}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select job for keywords" />
                  </SelectTrigger>
                  <SelectContent>
                    {jobs.map((j) => (
                      <SelectItem key={j.id} value={j.id}>
                        {j.role || j.id.slice(0, 8)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button
              onClick={handleCheck}
              disabled={loading || !selectedResume}
              className="w-full"
            >
              <Target className="h-4 w-4 mr-2" />
              {loading ? "Checking..." : "Run ATS Check"}
            </Button>
          </CardContent>
        </Card>

        {result && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
              <CardContent className="p-8 flex flex-col items-center gap-6">
                <ScoreRing score={result.score} />
                <div className="text-center space-y-1">
                  <p className="font-semibold">{result.resume_quality}</p>
                  <p className="text-sm text-muted-foreground">
                    {result.resume_completeness}
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.missing_keywords?.length > 0 && (
                <Card className="border-amber-500/20 bg-amber-500/[0.02]">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                      <AlertTriangle className="h-3 w-3" />
                      Missing Keywords
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-1.5">
                      {result.missing_keywords.map((k, i) => (
                        <Badge
                          key={i}
                          variant="outline"
                          className="border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs"
                        >
                          {k}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              {result.formatting_issues?.length > 0 && (
                <Card className="border-destructive/20 bg-destructive/[0.02]">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs uppercase tracking-wider text-destructive flex items-center gap-1.5">
                      <AlertTriangle className="h-3 w-3" />
                      Formatting Issues
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-1.5">
                      {result.formatting_issues.map((f, i) => (
                        <li
                          key={i}
                          className="text-xs text-foreground/70 flex items-start gap-1.5"
                        >
                          <span className="text-destructive">•</span>
                          {f}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>

            {result.suggestions?.length > 0 && (
              <Card className="border-primary/20 bg-primary/[0.02]">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <Lightbulb className="h-3 w-3" />
                    Suggestions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {result.suggestions.map((s, i) => (
                      <li
                        key={i}
                        className="text-sm text-foreground/80 flex items-start gap-2"
                      >
                        <CheckCircle className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
