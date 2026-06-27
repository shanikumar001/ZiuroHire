import {
  apiCompareCandidates,
  apiListJobs,
  apiListResumes,
} from "@/api/hiring";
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
  CandidateComparison,
  JobListItem,
  ResumeListItem,
} from "@/types/hiring";
import { GitCompare, Sparkles, Trophy } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { toast } from "sonner";

export default function ComparisonPage() {
  const [resumes, setResumes] = useState<ResumeListItem[]>([]);
  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [resumeA, setResumeA] = useState("");
  const [resumeB, setResumeB] = useState("");
  const [selectedJob, setSelectedJob] = useState("");
  const [loading, setLoading] = useState(false);
  const [comparison, setComparison] = useState<CandidateComparison | null>(
    null,
  );

  useEffect(() => {
    apiListResumes().then((r) => setResumes(r.resumes));
    apiListJobs().then((r) => setJobs(r.jobs));
  }, []);

  const handleCompare = async () => {
    if (!resumeA || !resumeB) {
      toast.error("Select both candidates");
      return;
    }
    if (resumeA === resumeB) {
      toast.error("Select different candidates");
      return;
    }
    setLoading(true);
    try {
      const res = await apiCompareCandidates(
        resumeA,
        resumeB,
        selectedJob || undefined,
      );
      setComparison(res.comparison);
      toast.success("Comparison complete!");
    } catch {
      toast.error("Comparison failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6 p-2">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-2xl font-bold font-display tracking-tight">
            Compare Candidates
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Side-by-side AI comparison with radar chart
          </p>
        </motion.div>

        <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Candidate A *
                </label>
                <Select value={resumeA} onValueChange={setResumeA}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select candidate A" />
                  </SelectTrigger>
                  <SelectContent>
                    {resumes.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name || r.id.slice(0, 8)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Candidate B *
                </label>
                <Select value={resumeB} onValueChange={setResumeB}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select candidate B" />
                  </SelectTrigger>
                  <SelectContent>
                    {resumes.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name || r.id.slice(0, 8)}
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
                    <SelectValue placeholder="Against job" />
                  </SelectTrigger>
                  <SelectContent>
                    {jobs.map((j) => (
                      <SelectItem key={j.id} value={j.id}>
                        {j.role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button
              onClick={handleCompare}
              disabled={loading || !resumeA || !resumeB}
              className="w-full"
            >
              <GitCompare className="h-4 w-4 mr-2" />
              {loading ? "Comparing..." : "Compare Candidates"}
            </Button>
          </CardContent>
        </Card>

        {comparison && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {/* Radar Chart */}
            {comparison.radar_chart_data?.length > 0 && (
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                    Skills Comparison
                  </CardTitle>
                  <div className="flex items-center gap-4 mt-2">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-primary" />
                      <span className="text-xs">
                        {comparison.candidate_a_name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ background: "oklch(0.58 0.14 25)" }}
                      />
                      <span className="text-xs">
                        {comparison.candidate_b_name}
                      </span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <RadarChart data={comparison.radar_chart_data}>
                      <PolarGrid stroke="oklch(var(--border))" />
                      <PolarAngleAxis
                        dataKey="category"
                        tick={{
                          fontSize: 11,
                          fill: "oklch(var(--muted-foreground))",
                        }}
                      />
                      <PolarRadiusAxis
                        angle={30}
                        domain={[0, 100]}
                        tick={{
                          fontSize: 9,
                          fill: "oklch(var(--muted-foreground))",
                        }}
                      />
                      <Radar
                        name={comparison.candidate_a_name}
                        dataKey="candidate_a_score"
                        stroke="oklch(0.72 0.17 70)"
                        fill="oklch(0.72 0.17 70)"
                        fillOpacity={0.2}
                        strokeWidth={2}
                      />
                      <Radar
                        name={comparison.candidate_b_name}
                        dataKey="candidate_b_score"
                        stroke="oklch(0.58 0.14 25)"
                        fill="oklch(0.58 0.14 25)"
                        fillOpacity={0.2}
                        strokeWidth={2}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* Comparison Table */}
            {comparison.comparison_table?.length > 0 && (
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm overflow-hidden">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                    Detailed Comparison
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/30 bg-muted/20">
                        <th className="text-left p-3 text-xs font-medium text-muted-foreground">
                          Dimension
                        </th>
                        <th className="text-left p-3 text-xs font-medium text-primary">
                          {comparison.candidate_a_name}
                        </th>
                        <th
                          className="text-left p-3 text-xs font-medium"
                          style={{ color: "oklch(0.58 0.14 25)" }}
                        >
                          {comparison.candidate_b_name}
                        </th>
                        <th className="text-center p-3 text-xs font-medium text-muted-foreground">
                          Winner
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.comparison_table.map((row, i) => (
                        <tr
                          key={i}
                          className="border-b border-border/10 hover:bg-muted/10"
                        >
                          <td className="p-3 font-medium text-xs">
                            {row.dimension}
                          </td>
                          <td className="p-3 text-xs text-foreground/70">
                            {row.candidate_a}
                          </td>
                          <td className="p-3 text-xs text-foreground/70">
                            {row.candidate_b}
                          </td>
                          <td className="p-3 text-center">
                            {row.winner === "A" && (
                              <Badge className="bg-primary/10 text-primary text-[10px]">
                                A
                              </Badge>
                            )}
                            {row.winner === "B" && (
                              <Badge
                                className="text-[10px]"
                                style={{
                                  background: "oklch(0.58 0.14 25 / 0.1)",
                                  color: "oklch(0.58 0.14 25)",
                                }}
                              >
                                B
                              </Badge>
                            )}
                            {row.winner === "Tie" && (
                              <Badge variant="outline" className="text-[10px]">
                                Tie
                              </Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}

            {/* Recommendation */}
            {comparison.hiring_recommendation && (
              <Card className="border-primary/20 bg-primary/[0.02]">
                <CardContent className="p-6 flex items-start gap-3">
                  <Trophy className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
                      AI Recommendation
                    </p>
                    <p className="text-sm text-foreground/80">
                      {comparison.hiring_recommendation}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
