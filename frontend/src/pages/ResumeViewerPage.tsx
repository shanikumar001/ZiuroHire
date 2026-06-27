import { apiAnalyzeResume, apiGetResume } from "@/api/hiring";
import { Layout } from "@/components/Layout";
import { Skeleton } from "@/components/LoadingSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ResumeData, ResumeSummary } from "@/types/hiring";
import { useNavigate } from "@tanstack/react-router";
import {
  Award,
  Briefcase,
  ChevronLeft,
  Code2,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export default function ResumeViewerPage() {
  const [resume, setResume] = useState<ResumeData | null>(null);
  const [summary, setSummary] = useState<ResumeSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const navigate = useNavigate();

  // Extract resume ID from URL path
  const resumeId = window.location.pathname.split("/resume/")[1];

  useEffect(() => {
    if (!resumeId) return;
    apiGetResume(resumeId)
      .then(setResume)
      .catch(() => toast.error("Resume not found"))
      .finally(() => setLoading(false));
  }, [resumeId]);

  const handleAnalyze = async () => {
    if (!resumeId) return;
    setAnalyzing(true);
    try {
      const result = await apiAnalyzeResume(resumeId);
      setSummary(result.summary);
      toast.success("Analysis complete!");
    } catch (err) {
      toast.error("Analysis failed");
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="max-w-4xl mx-auto space-y-6 p-2">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-48 col-span-1" />
            <Skeleton className="h-48 col-span-2" />
          </div>
        </div>
      </Layout>
    );
  }

  if (!resume) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-96 gap-4">
          <p className="text-muted-foreground">Resume not found</p>
          <Button
            variant="outline"
            onClick={() => navigate({ to: "/resume/upload" as string })}
          >
            Upload a Resume
          </Button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6 p-2">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate({ to: "/dashboard" as string })}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold font-display tracking-tight">
                {resume.name || "Candidate"}
              </h1>
              <p className="text-sm text-muted-foreground">{resume.filename}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleAnalyze}
              disabled={analyzing}
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              {analyzing ? "Analyzing..." : "AI Analysis"}
            </Button>
            <Button
              size="sm"
              onClick={() =>
                navigate({ to: "/ats" as string, search: { resumeId } })
              }
            >
              ATS Check
            </Button>
          </div>
        </motion.div>

        {/* Contact + Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="border-border/40 bg-card/60 backdrop-blur-sm h-full">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Contact
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {resume.email && (
                  <div className="flex items-center gap-2 text-sm">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                    {resume.email}
                  </div>
                )}
                {resume.phone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    {resume.phone}
                  </div>
                )}
                {resume.location && (
                  <div className="flex items-center gap-2 text-sm">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                    {resume.location}
                  </div>
                )}
                {resume.total_experience_years != null && (
                  <Badge variant="outline" className="mt-2">
                    {resume.total_experience_years} years exp
                  </Badge>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="md:col-span-2"
          >
            <Card className="border-border/40 bg-card/60 backdrop-blur-sm h-full">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Summary
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-foreground/80 leading-relaxed">
                  {resume.summary ||
                    "No summary available. Click 'AI Analysis' to generate one."}
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Skills */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <Code2 className="h-3.5 w-3.5" /> Skills (
                {resume.skills?.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {(resume.skills || []).map((s, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.2 + i * 0.02 }}
                  >
                    <Badge className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/20 transition-colors cursor-default">
                      {typeof s === "string" ? s : s.name}
                      {typeof s !== "string" && s.proficiency && (
                        <span className="ml-1 text-[10px] opacity-60">
                          • {s.proficiency}
                        </span>
                      )}
                    </Badge>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Experience */}
        {resume.experience?.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Briefcase className="h-3.5 w-3.5" /> Experience (
                  {resume.experience.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {resume.experience.map((exp, i) => (
                  <div
                    key={i}
                    className="relative pl-6 pb-4 border-l-2 border-border/30 last:pb-0"
                  >
                    <div className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-primary" />
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold text-sm">{exp.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {exp.company}
                          {exp.location ? ` — ${exp.location}` : ""}
                        </p>
                      </div>
                      {exp.duration && (
                        <Badge
                          variant="outline"
                          className="text-[10px] shrink-0"
                        >
                          {exp.duration}
                        </Badge>
                      )}
                    </div>
                    {exp.description && (
                      <p className="text-xs text-foreground/70 mt-1.5 leading-relaxed">
                        {exp.description}
                      </p>
                    )}
                    {exp.highlights?.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {exp.highlights.map((h, j) => (
                          <li
                            key={j}
                            className="text-xs text-foreground/60 flex items-start gap-1.5"
                          >
                            <span className="text-primary mt-0.5">•</span>
                            {h}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Education */}
        {resume.education?.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <GraduationCap className="h-3.5 w-3.5" /> Education
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {resume.education.map((edu, i) => (
                  <div
                    key={i}
                    className="flex items-start justify-between p-3 rounded-xl bg-muted/20"
                  >
                    <div>
                      <p className="font-semibold text-sm">{edu.degree}</p>
                      <p className="text-sm text-muted-foreground">
                        {edu.institution}
                      </p>
                      {edu.field_of_study && (
                        <p className="text-xs text-muted-foreground/60">
                          {edu.field_of_study}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      {edu.year && (
                        <Badge variant="outline" className="text-[10px]">
                          {edu.year}
                        </Badge>
                      )}
                      {edu.gpa && (
                        <p className="text-xs text-muted-foreground mt-1">
                          GPA: {edu.gpa}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Projects */}
        {resume.projects?.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
          >
            <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Star className="h-3.5 w-3.5" /> Projects (
                  {resume.projects.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {resume.projects.map((p, i) => (
                  <div key={i} className="p-3 rounded-xl bg-muted/20 space-y-2">
                    <p className="font-semibold text-sm">{p.name}</p>
                    <p className="text-xs text-foreground/70">
                      {p.description}
                    </p>
                    {p.technologies?.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {p.technologies.map((t, j) => (
                          <Badge
                            key={j}
                            variant="secondary"
                            className="text-[10px]"
                          >
                            {t}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* AI Analysis Results */}
        {summary && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <h2 className="text-lg font-bold font-display flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> AI Analysis
            </h2>

            <Card className="border-primary/20 bg-primary/[0.02]">
              <CardContent className="p-6 space-y-4">
                <p className="text-sm leading-relaxed">
                  {summary.professional_summary}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500 mb-2">
                      Strengths
                    </p>
                    <ul className="space-y-1.5">
                      {summary.strengths?.map((s, i) => (
                        <li
                          key={i}
                          className="text-xs text-foreground/70 flex items-start gap-1.5"
                        >
                          <Trophy className="h-3 w-3 text-emerald-500 mt-0.5 shrink-0" />
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-500 mb-2">
                      Areas for Improvement
                    </p>
                    <ul className="space-y-1.5">
                      {summary.weaknesses?.map((w, i) => (
                        <li
                          key={i}
                          className="text-xs text-foreground/70 flex items-start gap-1.5"
                        >
                          <Award className="h-3 w-3 text-amber-500 mt-0.5 shrink-0" />
                          {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {summary.growth_potential && (
                  <div className="mt-3 p-3 rounded-xl bg-muted/30">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Growth Potential
                    </p>
                    <p className="text-xs text-foreground/70">
                      {summary.growth_potential}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
