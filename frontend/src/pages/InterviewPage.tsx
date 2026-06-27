import {
  apiGenerateQuestions,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  InterviewQuestions,
  JobListItem,
  QuestionItem,
  ResumeListItem,
} from "@/types/hiring";
import { Copy, MessageCircle, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const difficultyColors: Record<string, string> = {
  Easy: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  Medium: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  Hard: "bg-destructive/10 text-destructive border-destructive/20",
};

function QuestionCard({ q, index }: { q: QuestionItem; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="p-4 rounded-xl bg-muted/20 border border-border/30 hover:border-border/50 transition-all group"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <p className="text-sm font-medium text-foreground/90">{q.question}</p>
          {q.context && (
            <p className="text-xs text-muted-foreground mt-2 italic">
              {q.context}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {q.difficulty && (
            <Badge
              variant="outline"
              className={`text-[10px] ${difficultyColors[q.difficulty] || ""}`}
            >
              {q.difficulty}
            </Badge>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => {
              navigator.clipboard.writeText(q.question);
              toast.success("Copied!");
            }}
          >
            <Copy className="h-3 w-3" />
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

export default function InterviewPage() {
  const [resumes, setResumes] = useState<ResumeListItem[]>([]);
  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [selectedResume, setSelectedResume] = useState("");
  const [selectedJob, setSelectedJob] = useState("");
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<InterviewQuestions | null>(null);

  useEffect(() => {
    apiListResumes().then((r) => setResumes(r.resumes));
    apiListJobs().then((r) => setJobs(r.jobs));
  }, []);

  const handleGenerate = async () => {
    if (!selectedResume) {
      toast.error("Select a resume");
      return;
    }
    setLoading(true);
    try {
      const res = await apiGenerateQuestions(
        selectedResume,
        selectedJob || undefined,
      );
      setQuestions(res.questions);
      toast.success("Interview questions generated!");
    } catch {
      toast.error("Generation failed");
    } finally {
      setLoading(false);
    }
  };

  const categories = questions
    ? [
        { key: "technical", label: "Technical", items: questions.technical },
        { key: "behavioral", label: "Behavioral", items: questions.behavioral },
        { key: "coding", label: "Coding", items: questions.coding },
        {
          key: "system_design",
          label: "System Design",
          items: questions.system_design,
        },
        { key: "hr", label: "HR", items: questions.hr },
      ]
    : [];

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-6 p-2">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-2xl font-bold font-display tracking-tight">
            Interview Questions
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            AI-generated personalized interview questions
          </p>
        </motion.div>

        <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Candidate *
                </label>
                <Select
                  value={selectedResume}
                  onValueChange={setSelectedResume}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select candidate" />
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
                    <SelectValue placeholder="Align to job" />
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
              onClick={handleGenerate}
              disabled={loading || !selectedResume}
              className="w-full"
            >
              <MessageCircle className="h-4 w-4 mr-2" />
              {loading ? "Generating..." : "Generate Questions"}
            </Button>
          </CardContent>
        </Card>

        {questions && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Tabs defaultValue="technical">
              <TabsList className="w-full justify-start">
                {categories.map((c) => (
                  <TabsTrigger key={c.key} value={c.key} className="text-xs">
                    {c.label} ({c.items?.length || 0})
                  </TabsTrigger>
                ))}
              </TabsList>
              {categories.map((c) => (
                <TabsContent
                  key={c.key}
                  value={c.key}
                  className="space-y-2 mt-4"
                >
                  {(c.items || []).map((q, i) => (
                    <QuestionCard key={i} q={q} index={i} />
                  ))}
                  {(!c.items || c.items.length === 0) && (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      No questions in this category
                    </p>
                  )}
                </TabsContent>
              ))}
            </Tabs>
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
