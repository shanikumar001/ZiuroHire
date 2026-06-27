import { apiListJobs, apiListResumes, apiRankCandidates } from "@/api/hiring";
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
import type {
  CandidateRanking,
  JobListItem,
  ResumeListItem,
} from "@/types/hiring";
import { BarChart3, Crown, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const verdictColors: Record<string, string> = {
  "Strong Hire":
    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  Hire: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  Consider:
    "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  Reject: "bg-destructive/10 text-destructive border-destructive/20",
};

export default function CandidateRankingPage() {
  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [selectedJob, setSelectedJob] = useState("");
  const [loading, setLoading] = useState(false);
  const [rankings, setRankings] = useState<CandidateRanking[]>([]);

  useEffect(() => {
    apiListJobs().then((r) => setJobs(r.jobs));
  }, []);

  const handleRank = async () => {
    if (!selectedJob) {
      toast.error("Select a job");
      return;
    }
    setLoading(true);
    try {
      const res = await apiRankCandidates(selectedJob);
      setRankings(res.rankings);
      toast.success(`Ranked ${res.total_candidates} candidates`);
    } catch {
      toast.error("Ranking failed");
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
            Candidate Ranking
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            AI-powered candidate ranking against job requirements
          </p>
        </motion.div>

        <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
          <CardContent className="p-6 space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Select Job
              </label>
              <Select value={selectedJob} onValueChange={setSelectedJob}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a job description" />
                </SelectTrigger>
                <SelectContent>
                  {jobs.map((j) => (
                    <SelectItem key={j.id} value={j.id}>
                      {j.role} {j.company ? `— ${j.company}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleRank}
              disabled={loading || !selectedJob}
              className="w-full"
            >
              <BarChart3 className="h-4 w-4 mr-2" />
              {loading ? "Ranking..." : "Rank All Candidates"}
            </Button>
          </CardContent>
        </Card>

        {rankings.length > 0 && (
          <div className="space-y-3">
            {rankings.map((r, i) => (
              <motion.div
                key={r.resume_id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08 }}
              >
                <Card
                  className={`border-border/40 bg-card/60 backdrop-blur-sm hover:border-border/60 transition-all ${i === 0 ? "ring-1 ring-primary/30" : ""}`}
                >
                  <CardContent className="p-5">
                    <div className="flex items-center gap-4">
                      <div
                        className={`h-10 w-10 rounded-xl flex items-center justify-center font-bold text-sm ${i === 0 ? "bg-primary/15 text-primary" : "bg-muted/50 text-muted-foreground"}`}
                      >
                        {i === 0 ? <Crown className="h-4 w-4" /> : `#${r.rank}`}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm truncate">
                            {r.candidate_name || "Unknown"}
                          </p>
                          <Badge
                            className={
                              verdictColors[r.verdict] || verdictColors.Consider
                            }
                            variant="outline"
                          >
                            {r.verdict}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {r.summary}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-2xl font-bold font-display text-primary">
                          {Math.round(r.overall_score)}
                        </p>
                        <p className="text-[10px] text-muted-foreground uppercase">
                          Score
                        </p>
                      </div>
                    </div>

                    {/* Score Breakdown Bars */}
                    {r.factors && (
                      <div className="mt-4 grid grid-cols-4 gap-2">
                        {Object.entries(r.factors)
                          .slice(0, 4)
                          .map(([key, val]) => (
                            <div key={key} className="space-y-1">
                              <p className="text-[9px] text-muted-foreground capitalize truncate">
                                {key.replace(/_/g, " ")}
                              </p>
                              <div className="h-1.5 bg-muted/50 rounded-full overflow-hidden">
                                <motion.div
                                  className="h-full bg-primary/60 rounded-full"
                                  initial={{ width: 0 }}
                                  animate={{ width: `${val}%` }}
                                  transition={{
                                    delay: 0.3 + i * 0.08,
                                    duration: 0.6,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
