import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CheckCircle,
  GitCompare,
  MessageCircle,
  Search,
  Upload,
} from "lucide-react";
import { motion } from "motion/react";

export const steps = [
  {
    step: "01",
    title: "Resumes",
    description: "Upload & AI parse profile structures",
    icon: Upload,
    url: "/resume/upload",
    color: "oklch(0.65 0.22 280)", // Purple
  },
  {
    step: "02",
    title: "Jobs",
    description: "Analyze and map spec configurations",
    icon: Briefcase,
    url: "/jobs",
    color: "oklch(0.62 0.22 150)", // Green
  },
  {
    step: "03",
    title: "ATS",
    description: "Evaluate keywords and score alignment",
    icon: CheckCircle,
    url: "/ats",
    color: "oklch(0.72 0.17 70)", // Orange
  },
  {
    step: "04",
    title: "Ranking",
    description: "Rank candidates using cognitive AI",
    icon: BarChart3,
    url: "/candidates/rank",
    color: "oklch(0.6 0.12 185)", // Sky
  },
  {
    step: "05",
    title: "Compare",
    description: "Side-by-side candidates review",
    icon: GitCompare,
    url: "/candidates/compare",
    color: "oklch(0.55 0.22 25)", // Rose
  },
  {
    step: "06",
    title: "Interview",
    description: "Generate candidate behavioral Qs",
    icon: MessageCircle,
    url: "/interview",
    color: "oklch(0.83 0.19 84)", // Yellow
  },
  {
    step: "07",
    title: "Search",
    description: "Natural language query candidate pool",
    icon: Search,
    url: "/search",
    color: "oklch(0.77 0.19 70)", // Amber
  },
];

interface WorkflowStepperProps {
  layout?: "horizontal" | "vertical";
  showDescription?: boolean;
}

export function WorkflowStepper({ layout = "horizontal", showDescription = false }: WorkflowStepperProps) {
  return (
    <div
      className={
        layout === "horizontal"
          ? "grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-6 justify-items-center w-full"
          : "grid grid-cols-1 md:grid-cols-2 gap-6 justify-items-center w-full"
      }
    >
      {steps.map((item, i) => {
        const Icon = item.icon;
        return (
          <motion.div
            key={item.url}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, duration: 0.4, ease: "easeOut" }}
            className="flex flex-col items-center gap-3 text-center"
          >
            <Link
              to={item.url}
              className="flex flex-col items-center justify-center h-[120px] w-[120px] rounded-full border border-border/40 bg-card/65 backdrop-blur-md hover:border-primary/40 hover:bg-primary/[0.01] hover:scale-[1.04] hover:shadow-md transition-all duration-300 group relative overflow-hidden aspect-square shrink-0"
            >
              {/* Background ambient radial glow on hover */}
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-[0.04] transition-opacity duration-300 pointer-events-none"
                style={{
                  background: `radial-gradient(circle at 50% 50%, ${item.color} 0%, transparent 70%)`,
                }}
              />

              <span
                className="text-[9px] font-bold font-mono tracking-wider opacity-40 group-hover:opacity-90 transition-opacity duration-300"
                style={{ color: item.color }}
              >
                {item.step}
              </span>

              <div
                className="p-2 rounded-full shrink-0 transition-transform group-hover:scale-110 duration-300 my-1.5"
                style={{
                  background: `${item.color}15`,
                  border: `1px solid ${item.color}20`,
                }}
              >
                <Icon className="h-4 w-4" style={{ color: item.color }} />
              </div>

              <h3 className="text-xs font-black text-foreground tracking-tight group-hover:text-primary transition-colors duration-200">
                {item.title}
              </h3>
            </Link>

            {/* {showDescription && (
              <div className="max-w-[120px]">
                <p className="text-[10px] text-muted-foreground/80 leading-normal line-clamp-2">
                  {item.description}
                </p>
              </div>
            )} */}
          </motion.div>
        );
      })}
    </div>
  );
}
