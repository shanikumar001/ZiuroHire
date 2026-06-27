import { apiSearchCandidates } from "@/api/hiring";
import { Layout } from "@/components/Layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { SearchResultItem } from "@/types/hiring";
import { useNavigate } from "@tanstack/react-router";
import { Search, Sparkles, User } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";

const EXAMPLE_QUERIES = [
  "Find Python developers with AI experience",
  "Frontend engineers who know React and TypeScript",
  "Senior backend developers with cloud experience",
  "ML engineers with PyTorch and NLP skills",
  "Full-stack developers with leadership experience",
];

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [searched, setSearched] = useState(false);
  const navigate = useNavigate();

  const handleSearch = async (q?: string) => {
    const searchQuery = q || query;
    if (!searchQuery.trim()) {
      toast.error("Enter a search query");
      return;
    }
    if (q) setQuery(q);
    setLoading(true);
    setSearched(true);
    try {
      const res = await apiSearchCandidates(searchQuery);
      setResults(res.results);
      if (res.results.length === 0)
        toast.info("No candidates matched your query");
    } catch {
      toast.error("Search failed");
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
            Candidate Search
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Search candidates using natural language
          </p>
        </motion.div>

        <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
          <CardContent className="p-6 space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="e.g. Find Python developers with AI experience..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="bg-background/50"
              />
              <Button onClick={() => handleSearch()} disabled={loading}>
                <Search className="h-4 w-4 mr-2" />
                {loading ? "..." : "Search"}
              </Button>
            </div>
            {!searched && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Try these example queries:
                </p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_QUERIES.map((eq, i) => (
                    <Button
                      key={i}
                      variant="outline"
                      size="sm"
                      className="text-xs h-7"
                      onClick={() => handleSearch(eq)}
                    >
                      {eq}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {searched && results.length === 0 && !loading && (
          <div className="text-center py-12 text-muted-foreground">
            <Search className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p className="text-sm">
              No candidates found. Upload resumes first!
            </p>
          </div>
        )}

        {results.length > 0 && (
          <div className="space-y-3">
            {results.map((r, i) => (
              <motion.div
                key={r.resume_id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
              >
                <Card
                  className="border-border/40 bg-card/60 backdrop-blur-sm hover:border-border/60 transition-all cursor-pointer"
                  onClick={() =>
                    navigate({ to: `/resume/${r.resume_id}` as string })
                  }
                >
                  <CardContent className="p-5">
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/15 flex items-center justify-center">
                        <User className="h-4 w-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm">
                            {r.candidate_name || "Unknown"}
                          </p>
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-primary/5 text-primary border-primary/20"
                          >
                            {Math.round(r.match_score)}% match
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {r.reason}
                        </p>
                        {r.skills_matched?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {r.skills_matched.map((s, j) => (
                              <Badge
                                key={j}
                                variant="secondary"
                                className="text-[10px]"
                              >
                                {s}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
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
