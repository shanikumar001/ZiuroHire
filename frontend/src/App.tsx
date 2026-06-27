import { Toaster } from "@/components/ui/sonner";
import {
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
  createHashHistory,
} from "@tanstack/react-router";
import { ThemeProvider } from "next-themes";
import { type ComponentType, Suspense, lazy } from "react";
import { Skeleton } from "./components/LoadingSkeleton";

// Lazy-loaded pages (existing)
const HomePage = lazy(() => import("./pages/HomePage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignupPage = lazy(() => import("./pages/SignupPage"));
const ChatPage = lazy(() => import("./pages/ChatPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

// Lazy-loaded pages (hiring intelligence)
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const ResumeUploadPage = lazy(() => import("./pages/ResumeUploadPage"));
const ResumeViewerPage = lazy(() => import("./pages/ResumeViewerPage"));
const JobAnalysisPage = lazy(() => import("./pages/JobAnalysisPage"));
const CandidateRankingPage = lazy(() => import("./pages/CandidateRankingPage"));
const ATSCheckerPage = lazy(() => import("./pages/ATSCheckerPage"));
const InterviewPage = lazy(() => import("./pages/InterviewPage"));
const ComparisonPage = lazy(() => import("./pages/ComparisonPage"));
const SearchPage = lazy(() => import("./pages/SearchPage"));
const WorkflowPage = lazy(() => import("./pages/WorkflowPage"));

// Lazy-loaded pages (new workflows)
const ResumeCheckerPage = lazy(() => import("./pages/ResumeCheckerPage"));
const HireProfessionalsPage = lazy(() => import("./pages/HireProfessionalsPage"));
const BulkShortlistPage = lazy(() => import("./pages/BulkShortlistPage"));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col gap-3 w-64">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  );
}

function withSuspense(Component: React.LazyExoticComponent<ComponentType>) {
  return function SuspenseWrapper() {
    return (
      <Suspense fallback={<PageLoader />}>
        <Component />
      </Suspense>
    );
  };
}

// Root route
const rootRoute = createRootRoute();

// Index route — redirect based on auth state
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: () => {
    const stored = localStorage.getItem("ZiuroHire-auth");
    let authenticated = false;
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          state?: { isAuthenticated?: boolean };
        };
        if (parsed?.state?.isAuthenticated) {
          authenticated = true;
        }
      } catch (e) {
        // ignore
      }
    }
    if (!authenticated) {
      throw redirect({ to: "/login" });
    }
  },
  component: withSuspense(HomePage),
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: withSuspense(LoginPage),
});

const signupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/signup",
  component: withSuspense(SignupPage),
});

const chatRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/chat",
  component: withSuspense(ChatPage),
});

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/profile",
  component: withSuspense(ProfilePage),
});

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/settings",
  component: withSuspense(SettingsPage),
});

// ─── Hiring Intelligence Routes ──────────────────────────────────────────────

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  component: withSuspense(DashboardPage),
});

const resumeUploadRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/resume/upload",
  component: withSuspense(ResumeUploadPage),
});

const resumeViewerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/resume/$resumeId",
  component: withSuspense(ResumeViewerPage),
});

const jobAnalysisRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/jobs",
  component: withSuspense(JobAnalysisPage),
});

const candidateRankingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/candidates/rank",
  component: withSuspense(CandidateRankingPage),
});

const atsCheckerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/ats",
  component: withSuspense(ATSCheckerPage),
});

const interviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/interview",
  component: withSuspense(InterviewPage),
});

const comparisonRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/candidates/compare",
  component: withSuspense(ComparisonPage),
});

const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/search",
  component: withSuspense(SearchPage),
});

const workflowRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/workflow",
  component: withSuspense(WorkflowPage),
});

// ─── New Workflow Routes ─────────────────────────────────────────────────────

const resumeCheckerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/resume-checker",
  component: withSuspense(ResumeCheckerPage),
});

const hireProfessionalsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/hire-professionals",
  component: withSuspense(HireProfessionalsPage),
});

const bulkShortlistRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/bulk-shortlist",
  component: withSuspense(BulkShortlistPage),
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  signupRoute,
  chatRoute,
  profileRoute,
  settingsRoute,
  // Hiring Intelligence
  dashboardRoute,
  resumeUploadRoute,
  resumeViewerRoute,
  jobAnalysisRoute,
  candidateRankingRoute,
  atsCheckerRoute,
  interviewRoute,
  comparisonRoute,
  searchRoute,
  workflowRoute,
  // New workflows
  resumeCheckerRoute,
  hireProfessionalsRoute,
  bulkShortlistRoute,
]);

const hashHistory = createHashHistory();

const router = createRouter({
  routeTree,
  history: hashHistory,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <RouterProvider router={router} />
      <Toaster position="top-right" richColors closeButton />
    </ThemeProvider>
  );
}
