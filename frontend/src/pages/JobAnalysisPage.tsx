import { apiAnalyzeJob } from "@/api/hiring";
import { Layout } from "@/components/Layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { JobDescriptionData } from "@/types/hiring";
import { Briefcase, CheckCircle, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";

export default function JobAnalysisPage() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [jobData, setJobData] = useState<JobDescriptionData | null>(null);

  const handleAnalyze = async () => {
    if (text.trim().length < 10) {
      toast.error("Please enter a longer job description");
      return;
    }
    setLoading(true);
    try {
      const result = await apiAnalyzeJob(text);
      setJobData(result.job_data);
      toast.success("Job description analyzed!");
    } catch (err) {
      toast.error("Analysis failed");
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
            Job Description Analysis
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Paste a job description to extract structured requirements
          </p>
        </motion.div>

        <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
          <CardContent className="p-6 space-y-4">
            <Textarea
              placeholder="Paste the job description here..."
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="min-h-[200px] resize-none bg-background/50"
            />
            <Button
              onClick={handleAnalyze}
              disabled={loading || text.trim().length < 10}
              className="w-full"
            >
              <Sparkles className="h-4 w-4 mr-2" />
              {loading ? "Analyzing..." : "Analyze Job Description"}
            </Button>
          </CardContent>
        </Card>

        {jobData && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <Card className="border-emerald-500/30 bg-emerald-500/5">
              <CardContent className="p-4 flex items-center gap-3">
                <CheckCircle className="h-5 w-5 text-emerald-500" />
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  Parsed successfully
                </span>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="border-border/40 bg-card/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                    Role Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-lg font-bold">{jobData.role || "—"}</p>
                  {jobData.company && (
                    <p className="text-sm text-muted-foreground">
                      {jobData.company}
                    </p>
                  )}
                  {jobData.seniority && (
                    <Badge variant="outline">{jobData.seniority}</Badge>
                  )}
                  {jobData.experience_required && (
                    <Badge variant="secondary">
                      {jobData.experience_required}
                    </Badge>
                  )}
                  {jobData.job_type && (
                    <Badge variant="secondary">{jobData.job_type}</Badge>
                  )}
                </CardContent>
              </Card>

              <Card className="border-border/40 bg-card/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                    Required Skills
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-1.5">
                    {jobData.required_skills?.map((s, i) => (
                      <Badge
                        key={i}
                        className="bg-primary/10 text-primary border-primary/20"
                      >
                        {s}
                      </Badge>
                    ))}
                  </div>
                  {jobData.preferred_skills?.length > 0 && (
                    <>
                      <p className="text-xs text-muted-foreground mt-3 mb-1.5">
                        Preferred
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {jobData.preferred_skills.map((s, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            {jobData.responsibilities?.length > 0 && (
              <Card className="border-border/40 bg-card/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                    Responsibilities
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5">
                    {jobData.responsibilities.map((r, i) => (
                      <li
                        key={i}
                        className="text-sm text-foreground/80 flex items-start gap-2"
                      >
                        <Briefcase className="h-3 w-3 text-primary mt-1 shrink-0" />
                        {r}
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
