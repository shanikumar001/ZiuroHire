import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Camera, Check, Edit2, Mail, Shield, User, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiUpdateProfile } from "../api/client";
import { Layout } from "../components/Layout";
import { ProfileSkeleton } from "../components/LoadingSkeleton";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { useAuthStore } from "../store/auth";

// ── Avatar ──────────────────────────────────────────────────────────────────
function InitialsAvatar({ name }: { name: string }) {
  const initials = name
    ? name
        .trim()
        .split(/\s+/)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  return (
    <motion.div
      whileHover={{ scale: 1.05 }}
      className="relative w-20 h-20 rounded-2xl flex-shrink-0 overflow-hidden"
    >
      {/* gradient ring */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary via-accent to-primary/40 p-[2px]">
        <div className="w-full h-full rounded-[calc(1rem-2px)] bg-card flex items-center justify-center">
          <span className="text-2xl font-bold font-display text-primary select-none">
            {initials}
          </span>
        </div>
      </div>
    </motion.div>
  );
}

// ── Info row ─────────────────────────────────────────────────────────────────
function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-border/40 last:border-0">
      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon className="w-4 h-4 text-primary" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">
          {label}
        </p>
        <p className="text-sm font-medium text-foreground break-words">
          {value}
        </p>
      </div>
    </div>
  );
}

// ── Profile content ───────────────────────────────────────────────────────────
function ProfileContent() {
  const { user, token, updateUser } = useAuthStore();

  const [isInitializing, setIsInitializing] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state mirrors current user values
  const [draftName, setDraftName] = useState(user?.name ?? "");
  const [draftEmail, setDraftEmail] = useState(user?.email ?? "");

  useEffect(() => {
    const t = setTimeout(() => setIsInitializing(false), 400);
    return () => clearTimeout(t);
  }, []);

  // Keep drafts in sync when entering edit mode
  const enterEdit = () => {
    setDraftName(user?.name ?? "");
    setDraftEmail(user?.email ?? "");
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setIsEditing(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const trimmedName = draftName.trim();
    const trimmedEmail = draftEmail.trim();
    if (!trimmedName || !trimmedEmail) return;

    // Optimistic update
    const previous = user ? { ...user } : null;
    updateUser({
      ...(user ?? { id: "", name: "", email: "" }),
      name: trimmedName,
      email: trimmedEmail,
    });

    setIsSaving(true);
    try {
      const result = await apiUpdateProfile(token, trimmedName, trimmedEmail);
      updateUser(result);
      toast.success("Profile updated!");
      setIsEditing(false);
    } catch (e) {
      // Rollback
      if (previous) updateUser(previous);
      const msg =
        e instanceof Error ? e.message : "Update failed. Please try again.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  if (isInitializing) return <ProfileSkeleton />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
      className="w-full max-w-xl mx-auto px-4 py-10"
    >
      {/* Page title */}
      <motion.h1
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.1, duration: 0.35 }}
        className="text-2xl font-bold font-display text-foreground mb-8 flex items-center gap-3"
      >
        <SidebarTrigger className="flex md:hidden" />
        Your Profile
      </motion.h1>

      {/* Hero identity card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.15, duration: 0.4 }}
        className="glass rounded-2xl p-6 mb-5 shadow-glass"
      >
        <div className="flex items-center gap-5">
          <InitialsAvatar name={user?.name ?? ""} />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold font-display text-foreground truncate">
              {user?.name ?? "—"}
            </p>
            <p className="text-sm text-muted-foreground truncate">
              {user?.email ?? "—"}
            </p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent/15 border border-accent/30 text-xs text-accent font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse inline-block" />
                Active
              </span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Details / Edit card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.4 }}
        className="glass rounded-2xl overflow-hidden shadow-glass"
      >
        {/* Card header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/40">
          <h2 className="text-sm font-semibold font-display text-foreground flex items-center gap-2">
            <User className="w-4 h-4 text-muted-foreground" />
            Account Details
          </h2>
          <AnimatePresence mode="wait">
            {!isEditing ? (
              <motion.div
                key="edit-btn"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.18 }}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={enterEdit}
                  className="gap-1.5 text-xs h-8 px-3"
                  data-ocid="profile-edit-btn"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="cancel-btn"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.18 }}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={cancelEdit}
                  className="gap-1.5 text-xs h-8 px-3 text-muted-foreground"
                  data-ocid="profile-cancel-btn"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* View mode */}
        <AnimatePresence mode="wait">
          {!isEditing ? (
            <motion.div
              key="view-mode"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="px-6 py-2"
              data-ocid="profile-view-mode"
            >
              <InfoRow
                icon={User}
                label="Full Name"
                value={user?.name ?? "—"}
              />
              <InfoRow
                icon={Mail}
                label="Email Address"
                value={user?.email ?? "—"}
              />
            </motion.div>
          ) : (
            /* Edit mode */
            <motion.form
              key="edit-mode"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              onSubmit={handleSave}
              className="px-6 py-5 flex flex-col gap-4"
              data-ocid="profile-edit-mode"
            >
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="profile-name"
                  className="text-xs font-medium text-muted-foreground uppercase tracking-wider"
                >
                  Full Name
                </Label>
                <Input
                  id="profile-name"
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  required
                  autoFocus
                  placeholder="Your full name"
                  className="bg-background/50 border-border/60 h-10 transition-smooth focus:border-primary/50"
                  data-ocid="profile-name-input"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="profile-email"
                  className="text-xs font-medium text-muted-foreground uppercase tracking-wider"
                >
                  Email Address
                </Label>
                <Input
                  id="profile-email"
                  type="email"
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                  className="bg-background/50 border-border/60 h-10 transition-smooth focus:border-primary/50"
                  data-ocid="profile-email-input"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={cancelEdit}
                  disabled={isSaving}
                  className="h-9 px-4 text-sm"
                >
                  Discard
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSaving || !draftName.trim() || !draftEmail.trim()}
                  className="h-9 px-5 gap-2 text-sm"
                  data-ocid="profile-save-btn"
                >
                  {isSaving ? (
                    <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  {isSaving ? "Saving…" : "Save Changes"}
                </Button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Subtle hint */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5, duration: 0.4 }}
        className="text-center text-xs text-muted-foreground/60 mt-6"
      >
        Changes are saved securely to your account.
      </motion.p>
    </motion.div>
  );
}

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <Layout>
        <ProfileContent />
      </Layout>
    </ProtectedRoute>
  );
}
