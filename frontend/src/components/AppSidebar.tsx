import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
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
  PlusCircle,
  Search,
  Settings,
  Sparkles,
  Upload,
  User,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";
import { apiLogout } from "../api/client";
import { useChat } from "../hooks/useChat";
import { useAuthStore } from "../store/auth";

/**
 * AppSidebar - Modern Left Sidebar Navigation
 * Integrated with Shadcn Sidebar primitives for a professional AI interface.
 */
export function AppSidebar() {
  const { user, token, clearAuth } = useAuthStore();
  const { clearHistory } = useChat();
  const navigate = useNavigate();
  const location = useLocation();
  const { setOpenMobile } = useSidebar();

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

  const handleNewChat = async () => {
    await clearHistory();
    navigate({ to: "/chat" });
    if (window.innerWidth < 768) setOpenMobile(false);
    toast.success("Started a fresh conversation");
  };

  const initials = user?.name
    ? user.name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
    : "U";

  const navItems = [
    {
      title: "Home",
      icon: Home,
      url: "/",
    },
    {
      title: "Chat",
      icon: MessageSquare,
      url: "/chat",
    },
    {
      title: "Profile",
      icon: User,
      url: "/profile",
    },
    {
      title: "Settings",
      icon: Settings,
      url: "/settings",
    },
  ];

  const hiringNavItems = [
    {
      title: "Hiring Flow",
      icon: Workflow,
      url: "/workflow",
    },
    {
      title: "Dashboard",
      icon: LayoutDashboard,
      url: "/dashboard",
    },
    {
      title: "Upload Resume",
      icon: Upload,
      url: "/resume/upload",
    },
    {
      title: "Jobs",
      icon: Briefcase,
      url: "/jobs",
    },
    {
      title: "Rank Candidates",
      icon: BarChart3,
      url: "/candidates/rank",
    },
    {
      title: "ATS Checker",
      icon: CheckCircle,
      url: "/ats",
    },
    {
      title: "Interview Prep",
      icon: MessageCircle,
      url: "/interview",
    },
    {
      title: "Compare",
      icon: GitCompare,
      url: "/candidates/compare",
    },
    {
      title: "Search",
      icon: Search,
      url: "/search",
    },
  ];

  return (
    <Sidebar variant="sidebar" collapsible="offcanvas">
      {/* Brand Header */}
      <SidebarHeader className="h-16 flex flex-row items-center justify-between px-4 border-b border-sidebar-border/50">
        <Link
          to="/"
          className="flex items-center gap-3 group"
          onClick={() => window.innerWidth < 768 && setOpenMobile(false)}
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary/30 to-accent/30 border border-primary/20 flex items-center justify-center group-hover:scale-105 transition-smooth shadow-sm">
            <Sparkles className="w-4 h-4 text-primary" />
          </div>
          <span className="text-lg font-bold font-display tracking-tight text-foreground bg-clip-text">
            ZiuroHire AI
          </span>
        </Link>
        <SidebarTrigger className="border border-sidebar-border/30 bg-background/50 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground text-foreground rounded-md" />
      </SidebarHeader>

      <SidebarContent className="px-2 py-4 gap-6">
        {/* Action Group */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={handleNewChat}
                  className="bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary h-11 transition-smooth border border-primary/10"
                >
                  <PlusCircle className="mr-2 h-4 w-4" />
                  <span className="font-semibold px-2">New Chat</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Navigation Group */}
        <SidebarGroup>
          <SidebarGroupLabel className="px-4 text-[10px] uppercase tracking-widest font-bold text-muted-foreground/60 mb-2">
            Platform
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {navItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location.pathname === item.url}
                    tooltip={item.title}
                    className={cn(
                      "h-10 px-4 rounded-xl transition-smooth",
                      location.pathname === item.url
                        ? "bg-accent/10 text-accent font-semibold border-l-2 border-accent rounded-l-none"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    <Link
                      to={item.url}
                      onClick={() =>
                        window.innerWidth < 768 && setOpenMobile(false)
                      }
                      className="flex items-center gap-3 w-full"
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Hiring Intelligence Group */}
        <SidebarGroup>
          <SidebarGroupLabel className="px-4 text-[10px] uppercase tracking-widest font-bold text-muted-foreground/60 mb-2">
            Hiring Intelligence
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {hiringNavItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location.pathname === item.url}
                    tooltip={item.title}
                    className={cn(
                      "h-10 px-4 rounded-xl transition-smooth",
                      location.pathname === item.url
                        ? "bg-accent/10 text-accent font-semibold border-l-2 border-accent rounded-l-none"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    <Link
                      to={item.url}
                      onClick={() =>
                        window.innerWidth < 768 && setOpenMobile(false)
                      }
                      className="flex items-center gap-3 w-full"
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Account Footer */}
      <SidebarFooter className="p-4 border-t border-sidebar-border/50 bg-muted/5 mt-auto">
        <SidebarMenu>
          <SidebarMenuItem>
            <div className="flex items-center gap-3 px-2 py-2 mb-2">
              <Avatar className="w-9 h-9 border border-border/40 shadow-sm">
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0 pr-2">
                <span className="text-sm font-semibold truncate text-foreground leading-tight">
                  {user?.name}
                </span>
                <span className="text-[10px] text-muted-foreground truncate">
                  {user?.email}
                </span>
              </div>
            </div>
            <SidebarMenuButton
              onClick={handleLogout}
              className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive h-9 rounded-lg transition-smooth"
            >
              <LogOut className="mr-3 h-4 w-4" />
              <span className="text-xs font-medium">Sign Out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
