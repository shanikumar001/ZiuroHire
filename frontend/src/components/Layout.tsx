import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  Briefcase,
  CheckCircle,
  GitCompare,
  Home,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  MessageSquare,
  Moon,
  PlusCircle,
  Search,
  Settings,
  Sun,
  Upload,
  User,
  Sparkles,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { apiLogout } from "../api/client";
import { useChat } from "../hooks/useChat";
import { usePreferences } from "../hooks/usePreferences";
import { useAuthStore } from "../store/auth";
import { Theme } from "../types";

interface LayoutProps {
  children: ReactNode;
  hideNav?: boolean;
  fullHeight?: boolean;
  className?: string;
}

interface LayoutInnerProps {
  children: ReactNode;
  fullHeight?: boolean;
  className?: string;
  user: any;
  handleLogout: () => void;
  navItems: any[];
  location: any;
  footerContent: ReactNode;
}

function LayoutInner({
  children,
  fullHeight,
  className,
  user,
  handleLogout,
  navItems,
  location,
  footerContent,
}: LayoutInnerProps) {
  const navigate = useNavigate();
  const { clearHistory } = useChat();
  const { setTheme, resolvedTheme } = useTheme();
  const { preferences, savePreferences } = usePreferences();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const handleNewChatClick = async () => {
    setPopoverOpen(false);
    await clearHistory();
    navigate({ to: "/chat" });
    toast.success("Started a fresh conversation");
  };

  const handleThemeToggle = () => {
    const isDark = resolvedTheme === "dark";
    const newThemeStr = isDark ? "light" : "dark";
    setTheme(newThemeStr);

    if (preferences) {
      const updated = {
        ...preferences,
        theme: isDark ? Theme.light : Theme.dark,
      };
      savePreferences(updated);
    }
    toast.success(`Switched to ${newThemeStr} theme`, { duration: 1500 });
  };

  const platformItems = navItems.filter(
    (item) =>
      item.url === "/chat" ||
      item.url === "/profile" ||
      item.url === "/settings",
  );

  const hiringItems = navItems.filter(
    (item) =>
      item.url !== "/chat" &&
      item.url !== "/profile" &&
      item.url !== "/settings",
  );

  const headerNavItems = navItems.filter(
    (item) =>
      item.url === "/" ||
      item.url === "/dashboard",
  );

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Main Content Area */}
      <SidebarInset className="flex flex-col min-w-0 bg-background/50 backdrop-blur-3xl overflow-hidden relative">
        {/* Top navbar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 px-4 md:px-8 border-b border-border/10 bg-background/30 backdrop-blur-md overflow-hidden">
          {/* Left side: brand logo */}
          <Link
            to="/"
            className="flex items-center gap-2 shrink-0 hover:opacity-90 transition-opacity"
          >
            {logoError ? (
              <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
            ) : (
              <img
                src="/assets/ZiuroHire_logo.png"
                alt="ZiuroHire AI Logo"
                className="h-8 w-8 object-contain rounded-[4px]"
                onError={() => setLogoError(true)}
              />
            )}
            <span className="text-sm font-bold font-display tracking-tight text-foreground whitespace-nowrap">
              ZiuroHire AI
            </span>
          </Link>

          {/* Middle: Scrollable Navigation Tabs */}
          <nav className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar select-none justify-center px-2 py-1">
            {headerNavItems.map((item) => {
              const Icon = item.icon;
              // Check if path matches exactly or if it is a subpath
              const isActive =
                location.pathname === item.url ||
                (item.url !== "/" &&
                  item.url !== "/chat" &&
                  item.url !== "/dashboard" &&
                  location.pathname.startsWith(item.url));
              return (
                <Link
                  key={item.url}
                  to={item.url}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all shrink-0",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{item.title}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right side: user profile / clickable avatar with popover */}
          {user && (
            <div className="flex items-center gap-3 shrink-0">
              <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                <PopoverTrigger asChild>
                  <button
                    className="flex items-center gap-2 hover:opacity-85 transition-opacity focus:outline-none focus-visible:ring-1 focus-visible:ring-ring p-0.5 rounded-md"
                    title="Open Navigation Menu"
                  >
                    {/* <span className="hidden sm:inline-block text-xs font-medium text-muted-foreground select-none">
                      {user.name}
                    </span> */}
                    <Avatar className="h-8 w-8 border border-border/20 bg-primary/10 cursor-pointer">
                      <AvatarFallback className="text-[10px] uppercase font-bold text-primary">
                        {user.name
                          ?.split(" ")
                          .map((n: string) => n[0])
                          .join("")
                          .slice(0, 2) || "U"}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  side="bottom"
                  sideOffset={8}
                  className="w-80 p-0 overflow-hidden bg-card/95 backdrop-blur-md border border-border/10 shadow-2xl rounded-md max-h-[85vh] flex flex-col z-50 animate-in fade-in-50 zoom-in-95 duration-100"
                >
                  {/* Popover Header: User Details & Theme Toggle */}
                  <div className="p-4 border-b border-border/10 bg-muted/20 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar className="w-10 h-10 border border-border/40 shadow-sm shrink-0">
                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                          {user.name
                            ?.split(" ")
                            .map((n: string) => n[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase() || "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-semibold truncate text-foreground leading-tight">
                          {user.name}
                        </span>
                        <span className="text-[10px] text-muted-foreground truncate">
                          {user.email}
                        </span>
                      </div>
                    </div>

                    {/* Theme Toggle Button */}
                    <button
                      onClick={handleThemeToggle}
                      className="p-2 rounded-lg border border-border/20 bg-background/50 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
                      title={
                        resolvedTheme === "dark"
                          ? "Switch to Light Theme"
                          : "Switch to Dark Theme"
                      }
                    >
                      {resolvedTheme === "dark" ? (
                        <Sun className="h-4 w-4 text-amber-500" />
                      ) : (
                        <Moon className="h-4 w-4 text-indigo-500" />
                      )}
                    </button>
                  </div>

                  {/* Popover Content (Scrollable if tall) */}
                  <div className="flex-1 overflow-y-auto no-scrollbar p-2 space-y-3">
                    {/* Action Group: New Chat */}
                    <div className="px-1">
                      <button
                        onClick={handleNewChatClick}
                        className="w-full flex items-center justify-center gap-2 bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary h-9 rounded-md transition-smooth border border-primary/10 text-xs font-semibold"
                      >
                        <PlusCircle className="h-3.5 w-3.5" />
                        <span>New Chat</span>
                      </button>
                    </div>

                    <div className="h-px bg-border/10" />

                    {/* Platform Group */}
                    <div className="space-y-1">
                      <span className="px-3 text-[9px] uppercase tracking-wider font-bold text-muted-foreground/60 select-none">
                        Platform
                      </span>
                      <div className="space-y-0.5">
                        {platformItems.map((item) => {
                          const Icon = item.icon;
                          const isActive = location.pathname === item.url;
                          return (
                            <Link
                              key={item.url}
                              to={item.url}
                              onClick={() => setPopoverOpen(false)}
                              className={cn(
                                "flex items-center gap-2.5 px-3 py-2 rounded-md text-xs transition-all",
                                isActive
                                  ? "bg-accent/15 text-accent font-semibold border-l-2 border-accent rounded-l-none"
                                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                              )}
                            >
                              <Icon className="h-3.5 w-3.5" />
                              <span>{item.title}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>

                    <div className="h-px bg-border/10" />

                    {/* Hiring Intelligence Group */}
                    <div className="space-y-1">
                      <span className="px-3 text-[9px] uppercase tracking-wider font-bold text-muted-foreground/60 select-none">
                        Hiring Intelligence
                      </span>
                      <div className="space-y-0.5">
                        {hiringItems.map((item) => {
                          const Icon = item.icon;
                          const isActive =
                            location.pathname === item.url ||
                            (item.url !== "/chat" &&
                              item.url !== "/dashboard" &&
                              location.pathname.startsWith(item.url));
                          return (
                            <Link
                              key={item.url}
                              to={item.url}
                              onClick={() => setPopoverOpen(false)}
                              className={cn(
                                "flex items-center gap-2.5 px-3 py-2 rounded-md text-xs transition-all",
                                isActive
                                  ? "bg-accent/15 text-accent font-semibold border-l-2 border-accent rounded-l-none"
                                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                              )}
                            >
                              <Icon className="h-3.5 w-3.5" />
                              <span>{item.title}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Popover Footer: Logout */}
                  <div className="p-2 border-t border-border/10 bg-muted/5">
                    <button
                      onClick={() => {
                        setPopoverOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center justify-start gap-2.5 px-3 py-2 text-destructive hover:bg-destructive/10 hover:text-destructive h-9 rounded-md transition-smooth text-xs font-medium"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          )}
        </header>

        <main
          className={cn(
            "flex-1 flex flex-col",
            fullHeight
              ? "overflow-hidden"
              : "overflow-y-auto pt-4 pb-12 px-4 md:px-8",
            className,
          )}
        >
          {children}
        </main>

        {/* Subtle footer integrated into the inset */}
        {!fullHeight && footerContent}
      </SidebarInset>
    </div>
  );
}

/**
 * Layout - Modern Sidebar-based Layout
 * replaces the top Navbar with a professional left sidebar.
 */
export function Layout({
  children,
  hideNav = false,
  fullHeight = false,
  className,
}: LayoutProps) {
  const { isAuthenticated, user, token, clearAuth } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    if (token) {
      try {
        await apiLogout(token);
      } catch {
        // ignore logout errors
      }
    }
    clearAuth();
    navigate({ to: "/login" });
    toast.success("Signed out successfully");
  };

  const navItems = [
    { title: "Home", icon: Home, url: "/" },
    { title: "Chat", icon: MessageSquare, url: "/chat" },
    { title: "Profile", icon: User, url: "/profile" },
    { title: "Settings", icon: Settings, url: "/settings" },
    { title: "Dashboard", icon: LayoutDashboard, url: "/dashboard" },
    { title: "Upload Resume", icon: Upload, url: "/resume/upload" },
    { title: "Jobs", icon: Briefcase, url: "/jobs" },
    { title: "Rank Candidates", icon: BarChart3, url: "/candidates/rank" },
    { title: "ATS Checker", icon: CheckCircle, url: "/ats" },
    { title: "Interview Prep", icon: MessageCircle, url: "/interview" },
    { title: "Compare", icon: GitCompare, url: "/candidates/compare" },
    { title: "Search", icon: Search, url: "/search" },
  ];

  const footerContent = (
    <footer
      className={cn(
        "bg-card/40 border-t border-border/20 py-1.5 shrink-0 px-6",
        fullHeight ? "text-[10px]" : "py-3",
      )}
    >
      <div className="flex items-center justify-between text-[10px] text-muted-foreground/60 uppercase tracking-tighter">
        <span>© {new Date().getFullYear()} ZiuroHire</span>
        <div className="flex gap-4">
          <span className="hover:text-foreground cursor-default transition-colors">
            Privacy
          </span>
          <span className="hover:text-foreground cursor-default transition-colors">
            Terms
          </span>
        </div>
      </div>
    </footer>
  );

  // If navigation is hidden or user isnt authenticated, show a simple layout
  if (hideNav || !isAuthenticated) {
    return (
      <div
        className={cn("min-h-screen flex flex-col bg-background", className)}
      >
        <main className="flex-1 flex flex-col">{children}</main>
      </div>
    );
  }

  return (
    <SidebarProvider defaultOpen={false}>
      <LayoutInner
        fullHeight={fullHeight}
        className={className}
        user={user}
        handleLogout={handleLogout}
        navItems={navItems}
        location={location}
        footerContent={footerContent}
      >
        {children}
      </LayoutInner>
    </SidebarProvider>
  );
}
