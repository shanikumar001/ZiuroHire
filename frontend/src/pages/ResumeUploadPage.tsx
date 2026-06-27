import { apiUploadResume, apiDeleteResumeImage } from "@/api/hiring";
import { Layout } from "@/components/Layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { ResumeData } from "@/types/hiring";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle,
  FileText,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

type UploadState = "idle" | "uploading" | "processing" | "success" | "error";

const DOCUMENT_EXTENSIONS = ["pdf", "docx", "doc", "xlsx", "xls", "csv", "tsv", "json", "jsonl", "txt", "text", "md", "markdown", "html", "htm", "xml", "yaml", "yml"];
const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "bmp", "gif", "tiff"];
const ALL_EXTENSIONS = [...DOCUMENT_EXTENSIONS, ...IMAGE_EXTENSIONS];

function isImageFile(filename: string): boolean {
  const ext = filename.split(".").pop()?.toLowerCase() || "";
  return IMAGE_EXTENSIONS.includes(ext);
}

export default function ResumeUploadPage() {
  const [state, setState] = useState<UploadState>("idle");
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [resumeData, setResumeData] = useState<ResumeData | null>(null);
  const [resumeId, setResumeId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isDeletingImage, setIsDeletingImage] = useState(false);
  const navigate = useNavigate();

  const handleUpload = useCallback(async (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !ALL_EXTENSIONS.includes(ext)) {
      toast.error(
        "Unsupported file type. Please upload a PDF, Word, Excel, CSV, JSON, TXT, or Image file.",
      );
      return;
    }
    if (file.size > 500 * 1024 * 1024) {
      toast.error("File too large. Maximum size is 500MB.");
      return;
    }

    setSelectedFile(file);
    setState("uploading");
    setProgress(0);
    setErrorMsg("");

    // If it's an image, create a preview URL
    if (isImageFile(file.name)) {
      const url = URL.createObjectURL(file);
      setImagePreviewUrl(url);
    } else {
      setImagePreviewUrl(null);
    }

    // Simulate progress animation
    const progressTimer = setInterval(() => {
      setProgress((p) => {
        if (p >= 40) {
          clearInterval(progressTimer);
          return 40;
        }
        return p + 5;
      });
    }, 100);

    try {
      setProgress(50);
      setState("processing");

      const result = await apiUploadResume(file, (pct) =>
        setProgress(50 + pct / 2),
      );

      clearInterval(progressTimer);
      setProgress(100);
      setState("success");
      setResumeData(result.resume_data);
      setResumeId(result.resume_id);

      // If image was uploaded, set the preview from the response data
      if (
        isImageFile(file.name) &&
        result.resume_data.profile_image &&
        result.resume_data.profile_image_mime
      ) {
        setImagePreviewUrl(
          `data:${result.resume_data.profile_image_mime};base64,${result.resume_data.profile_image}`,
        );
      }

      toast.success(
        `Resume uploaded! Extracted data for ${result.resume_data.name || "candidate"}`,
      );
    } catch (err: unknown) {
      clearInterval(progressTimer);
      setState("error");
      const msg = err instanceof Error ? err.message : "Upload failed";
      setErrorMsg(msg);
      toast.error(msg);
    }
  }, []);

  const handleDeleteImage = useCallback(async () => {
    if (!resumeId) return;
    setIsDeletingImage(true);
    try {
      await apiDeleteResumeImage(resumeId);
      setImagePreviewUrl(null);
      toast.success("Image deleted successfully");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete image";
      toast.error(msg);
    } finally {
      setIsDeletingImage(false);
    }
  }, [resumeId]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleUpload(file);
    },
    [handleUpload],
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleUpload(file);
    },
    [handleUpload],
  );

  const reset = () => {
    setState("idle");
    setProgress(0);
    setResumeData(null);
    setResumeId(null);
    setErrorMsg("");
    setSelectedFile(null);
    if (imagePreviewUrl && imagePreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(null);
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-6 p-2">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-2xl font-bold font-display tracking-tight">
            Upload Resume
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Upload a PDF, DOCX, or image (PNG, JPG, WEBP) for AI-powered
            analysis
          </p>
        </motion.div>

        {/* Upload Zone */}
        <AnimatePresence mode="wait">
          {state === "idle" && (
            <motion.div
              key="dropzone"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
            >
              <label
                htmlFor="resume-file-input"
                className={`
                  relative cursor-pointer block rounded-2xl border-2 border-dashed
                  transition-all duration-300 p-12
                  ${
                    dragOver
                      ? "border-primary bg-primary/5 scale-[1.01]"
                      : "border-border/50 hover:border-primary/40 hover:bg-muted/20"
                  }
                `}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
              >
                <div className="flex flex-col items-center gap-4 text-center">
                  <div className="flex items-center gap-3">
                    <div className="h-14 w-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                      <Upload className="h-6 w-6 text-primary" />
                    </div>
                    <div className="h-14 w-14 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center">
                      <ImageIcon className="h-6 w-6 text-accent-foreground" />
                    </div>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-foreground">
                      Drop your resume here
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      or click to browse — PDF, Word, Excel, CSV, JSON, TXT, or Images accepted (max
                      500MB)
                    </p>
                  </div>

                  {/* File type badges */}
                  <div className="flex flex-wrap justify-center gap-2 mt-1">
                    <Badge variant="outline" className="text-xs border-primary/30 text-primary">
                      <FileText className="h-3 w-3 mr-1" />
                      PDF / DOCX
                    </Badge>
                    <Badge variant="outline" className="text-xs border-primary/30 text-primary">
                      <FileText className="h-3 w-3 mr-1" />
                      CSV / JSON
                    </Badge>
                    <Badge variant="outline" className="text-xs border-primary/30 text-primary">
                      <FileText className="h-3 w-3 mr-1" />
                      XLSX / TXT
                    </Badge>
                    <Badge variant="outline" className="text-xs border-accent/30 text-accent-foreground">
                      <ImageIcon className="h-3 w-3 mr-1" />
                      PNG / JPG / WEBP
                    </Badge>
                  </div>

                  <Button
                    variant="outline"
                    className="mt-2 border-primary/30 text-primary hover:bg-primary/10"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      document.getElementById("resume-file-input")?.click();
                    }}
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    Select File
                  </Button>
                </div>
                <input
                  id="resume-file-input"
                  type="file"
                  accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.tsv,.json,.jsonl,.txt,.text,.md,.markdown,.html,.htm,.xml,.yaml,.yml,.png,.jpg,.jpeg,.webp,.bmp,.gif,.tiff"
                  className="hidden"
                  onChange={handleFileSelect}
                />
              </label>
            </motion.div>
          )}

          {(state === "uploading" || state === "processing") && (
            <motion.div
              key="progress"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
                <CardContent className="p-8">
                  <div className="flex flex-col items-center gap-6 text-center">
                    {/* Image preview during upload */}
                    {imagePreviewUrl && (
                      <div className="w-32 h-32 rounded-xl overflow-hidden border border-border/30 shadow-md">
                        <img
                          src={imagePreviewUrl}
                          alt="Uploading preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{
                        duration: 2,
                        repeat: Number.POSITIVE_INFINITY,
                        ease: "linear",
                      }}
                      className="h-14 w-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center"
                    >
                      <Sparkles className="h-6 w-6 text-primary" />
                    </motion.div>
                    <div>
                      <p className="text-lg font-semibold">
                        {state === "uploading"
                          ? "Uploading..."
                          : selectedFile && isImageFile(selectedFile.name)
                            ? "AI is extracting text from your image..."
                            : "AI is analyzing your resume..."}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {selectedFile?.name}
                      </p>
                    </div>
                    <div className="w-full max-w-md">
                      <Progress value={progress} className="h-2" />
                      <p className="text-xs text-muted-foreground mt-2">
                        {Math.round(progress)}%
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {state === "error" && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <Card className="border-destructive/30 bg-destructive/5">
                <CardContent className="p-8">
                  <div className="flex flex-col items-center gap-4 text-center">
                    <div className="h-14 w-14 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center">
                      <AlertCircle className="h-6 w-6 text-destructive" />
                    </div>
                    <div>
                      <p className="text-lg font-semibold text-destructive">
                        Upload Failed
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {errorMsg}
                      </p>
                    </div>
                    <Button onClick={reset} variant="outline">
                      Try Again
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {state === "success" && resumeData && (
            <motion.div
              key="success"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {/* Success Banner */}
              <Card className="border-emerald-500/30 bg-emerald-500/5">
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center">
                      <CheckCircle className="h-5 w-5 text-emerald-500" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                        Resume parsed successfully!
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {resumeData.name || "Candidate"} —{" "}
                        {resumeData.skills?.length || 0} skills detected
                        {selectedFile && isImageFile(selectedFile.name) && (
                          <span className="ml-1 text-accent-foreground">
                            (from image)
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={reset}>
                        <Upload className="h-3.5 w-3.5 mr-1.5" />
                        Upload Another
                      </Button>
                      {resumeId && (
                        <Button
                          size="sm"
                          onClick={() =>
                            navigate({ to: `/resume/${resumeId}` as string })
                          }
                        >
                          View Details
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Image Preview Card */}
              {imagePreviewUrl && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  <Card className="border-border/40 bg-card/60">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                          <ImageIcon className="h-4 w-4" />
                          Uploaded Image
                        </CardTitle>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 px-3"
                          onClick={handleDeleteImage}
                          disabled={isDeletingImage}
                        >
                          {isDeletingImage ? (
                            <motion.div
                              animate={{ rotate: 360 }}
                              transition={{
                                duration: 1,
                                repeat: Number.POSITIVE_INFINITY,
                                ease: "linear",
                              }}
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                            </motion.div>
                          ) : (
                            <>
                              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                              Delete Image
                            </>
                          )}
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="relative rounded-xl overflow-hidden border border-border/30 bg-muted/20 max-h-80 flex items-center justify-center">
                        <img
                          src={imagePreviewUrl}
                          alt="Resume image"
                          className="max-h-80 w-auto object-contain"
                        />
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {/* Parsed Data Preview */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Contact Info */}
                <Card className="border-border/40 bg-card/60">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground">
                      Contact
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="text-xl font-bold font-display">
                      {resumeData.name || "—"}
                    </p>
                    {resumeData.email && (
                      <p className="text-sm text-muted-foreground">
                        {resumeData.email}
                      </p>
                    )}
                    {resumeData.location && (
                      <p className="text-sm text-muted-foreground">
                        {resumeData.location}
                      </p>
                    )}
                    {resumeData.total_experience_years != null && (
                      <Badge variant="outline" className="mt-2">
                        {resumeData.total_experience_years} years experience
                      </Badge>
                    )}
                  </CardContent>
                </Card>

                {/* Skills */}
                <Card className="border-border/40 bg-card/60">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground">
                      Skills ({resumeData.skills?.length || 0})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-1.5">
                      {(resumeData.skills || []).slice(0, 15).map((s, i) => (
                        <Badge
                          key={i}
                          variant="secondary"
                          className="text-xs bg-primary/10 text-primary border-primary/20"
                        >
                          {typeof s === "string" ? s : s.name}
                        </Badge>
                      ))}
                      {(resumeData.skills?.length || 0) > 15 && (
                        <Badge variant="outline" className="text-xs">
                          +{resumeData.skills.length - 15} more
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
