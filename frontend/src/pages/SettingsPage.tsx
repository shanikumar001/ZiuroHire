import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Switch } from "@/components/ui/switch";
import { Moon, Sliders, Sun, Type, Volume2, VolumeX } from "lucide-react";
import { motion } from "motion/react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Layout } from "../components/Layout";
import { SettingsSkeleton } from "../components/LoadingSkeleton";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { useIsMobile } from "../hooks/use-mobile";
import { usePreferences } from "../hooks/usePreferences";
import { useVoice } from "../hooks/useVoice";
import { BubbleStyle, Theme } from "../types";
import type { UserPreferences } from "../types";

// Font size presets
const FONT_SIZES = [
  { label: "Small", value: 13 },
  { label: "Medium", value: 15 },
  { label: "Large", value: 18 },
] as const;

// Section card wrapper
function SettingsCard({
  title,
  icon,
  delay = 0,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      className="glass rounded-2xl p-6 mb-4 shadow-glass"
    >
      <h2 className="text-sm font-semibold font-display text-foreground mb-5 flex items-center gap-2 uppercase tracking-widest">
        <span className="text-primary">{icon}</span>
        {title}
      </h2>
      {children}
    </motion.div>
  );
}

// Row wrapper for consistent spacing
function SettingsRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <Label className="text-sm font-medium leading-none">{label}</Label>
        {description && (
          <p className="text-xs text-muted-foreground mt-1">{description}</p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SettingsContent() {
  const { preferences, isLoading, isSaving, savePreferences } =
    usePreferences();
  const { voices, textToSpeech, stopSpeaking, isSpeaking } = useVoice();
  const { setTheme } = useTheme();

  const [draft, setDraft] = useState<UserPreferences>(preferences);
  const [voiceDraft, setVoiceDraft] = useState(preferences.voice ?? "default");
  const [isInitializing, setIsInitializing] = useState(true);

  // Track if auto-save is pending
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setIsInitializing(false), 400);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (preferences) {
      setDraft(preferences);
      setVoiceDraft(preferences.voice ?? "default");
    }
  }, [preferences]);

  // Debounced auto-save for appearance changes
  const triggerAutoSave = useCallback(
    (updated: UserPreferences) => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = setTimeout(() => {
        savePreferences(updated);
        toast.success("Appearance saved", { duration: 2000 });
      }, 1000);
    },
    [savePreferences],
  );

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, []);

  const handleThemeChange = (isDark: boolean) => {
    const newTheme = isDark ? Theme.dark : Theme.light;
    const updated = { ...draft, theme: newTheme };
    setDraft(updated);
    setTheme(isDark ? "dark" : "light");
    triggerAutoSave(updated);
  };

  const handleFontSizeChange = (size: number) => {
    const updated = { ...draft, fontSize: size };
    setDraft(updated);
    triggerAutoSave(updated);
  };

  const handleBubbleStyleChange = (val: string) => {
    const updated = { ...draft, bubbleStyle: val as BubbleStyle };
    setDraft(updated);
    triggerAutoSave(updated);
  };

  const handleVoiceEnabledChange = (enabled: boolean) => {
    const updated = { ...draft, voiceEnabled: enabled };
    setDraft(updated);
    savePreferences(updated);
    toast.success(
      enabled ? "Voice response enabled" : "Voice response disabled",
    );
  };

  const handleSaveVoice = () => {
    const updated = { ...draft, voice: voiceDraft };
    setDraft(updated);
    savePreferences(updated);
    toast.success("Voice preference saved!");
  };

  const handlePreviewVoice = () => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    const selectedVoice = voices.find((v) => v.name === voiceDraft);
    const voiceIndex = selectedVoice ? voices.indexOf(selectedVoice) : 0;
    textToSpeech(
      "Hello! This is how I'll sound when reading responses aloud.",
      voiceIndex,
    );
  };

  if (isInitializing || isLoading) return <SettingsSkeleton />;

  const isDark = draft.theme === Theme.dark;
  const currentFontLabel =
    FONT_SIZES.find((f) => f.value === draft.fontSize)?.label ?? "Medium";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="max-w-xl mx-auto px-4 py-8"
    >
      {/* Page header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mb-7"
      >
        <div className="flex items-center gap-3 mb-1">
          <SidebarTrigger className="flex md:hidden -ml-2 mr-2" />
          <div className="p-2 rounded-xl bg-primary/10 border border-primary/20">
            <Sliders className="w-5 h-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold font-display text-foreground">
            Settings
          </h1>
        </div>
        <p className="text-sm text-muted-foreground ml-1">
          Customize your ZiuroHire experience
        </p>
      </motion.div>

      {/* ── Appearance Section ─────────────────────────────── */}
      <SettingsCard
        title="Appearance"
        icon={<Sun className="w-4 h-4" />}
        delay={0.05}
      >
        <div className="flex flex-col divide-y divide-border/40">
          {/* Theme toggle */}
          <SettingsRow
            label="Dark Mode"
            description="Toggle between light and dark interface"
          >
            <div className="flex items-center gap-2">
              <Sun className="w-3.5 h-3.5 text-muted-foreground" />
              <Switch
                checked={isDark}
                onCheckedChange={handleThemeChange}
                data-ocid="settings-theme-toggle"
              />
              <Moon className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </SettingsRow>

          {/* Font size */}
          <div className="py-3">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Type className="w-4 h-4 text-muted-foreground" />
                <Label className="text-sm font-medium">Font Size</Label>
              </div>
              <Badge
                variant="secondary"
                className="text-xs font-mono"
                data-ocid="settings-font-size-label"
              >
                {currentFontLabel}
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {FONT_SIZES.map(({ label, value }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => handleFontSizeChange(value)}
                  data-ocid={`settings-font-size-${label.toLowerCase()}`}
                  className={[
                    "rounded-xl py-2.5 text-sm font-medium transition-smooth border",
                    draft.fontSize === value
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-background/50 text-muted-foreground border-border/50 hover:border-primary/40 hover:text-foreground",
                  ].join(" ")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Bubble style */}
          <div className="pt-3">
            <Label className="text-sm font-medium mb-2 block">
              Chat Bubble Style
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    value: BubbleStyle.rounded,
                    label: "Rounded",
                    preview: "rounded-xl",
                  },
                  {
                    value: BubbleStyle.sharp,
                    label: "Sharp",
                    preview: "rounded-sm",
                  },
                  {
                    value: BubbleStyle.minimal,
                    label: "Minimal",
                    preview: "rounded-none border-l-2 border-primary",
                  },
                ] as const
              ).map(({ value, label, preview }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleBubbleStyleChange(value)}
                  data-ocid={`settings-bubble-${label.toLowerCase()}`}
                  className={[
                    "flex flex-col items-center gap-2 py-3 px-2 transition-smooth border rounded-xl",
                    draft.bubbleStyle === value
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border/50 bg-background/40 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  ].join(" ")}
                >
                  <span
                    className={`w-10 h-5 bg-muted-foreground/25 ${preview}`}
                  />
                  <span className="text-xs font-medium">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Auto-save indicator */}
        <p className="text-[11px] text-muted-foreground/60 mt-4 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-accent inline-block" />
          Changes are auto-saved after 1 second
        </p>
      </SettingsCard>

      {/* ── Voice Section ──────────────────────────────────── */}
      <SettingsCard
        title="Voice"
        icon={<Volume2 className="w-4 h-4" />}
        delay={0.12}
      >
        <div className="flex flex-col gap-4">
          {/* Voice toggle */}
          <SettingsRow
            label="Voice Response"
            description="Automatically read AI responses aloud"
          >
            <div className="flex items-center gap-2">
              <VolumeX className="w-3.5 h-3.5 text-muted-foreground" />
              <Switch
                checked={draft.voiceEnabled}
                onCheckedChange={handleVoiceEnabledChange}
                data-ocid="settings-voice-enable-toggle"
              />
              <Volume2 className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </SettingsRow>

          <div className="h-px bg-border/40 my-1" />

          {/* Voice selector */}
          <div className="flex flex-col gap-1.5">
            <Label className="text-sm font-medium">AI Response Voice</Label>
            <Select value={voiceDraft} onValueChange={setVoiceDraft}>
              <SelectTrigger
                className="bg-background/50 border-border/60 h-10"
                data-ocid="settings-voice-select"
              >
                <SelectValue placeholder="Select a voice" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="default">Default (System)</SelectItem>
                {voices.map((v, i) => (
                  <SelectItem key={`${v.name}-${i}`} value={v.name}>
                    {v.name}
                    {v.lang ? (
                      <span className="ml-1 text-muted-foreground text-xs">
                        ({v.lang})
                      </span>
                    ) : null}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {voices.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No voices detected — browser TTS may not be supported.
              </p>
            )}
          </div>

          {/* Preview + Save row */}
          <div className="flex items-center gap-3 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePreviewVoice}
              disabled={voices.length === 0}
              data-ocid="settings-voice-preview"
              className="gap-2 flex-1 sm:flex-none"
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="w-4 h-4" />
                  Stop Preview
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  Preview Voice
                </>
              )}
            </Button>

            <Button
              type="button"
              onClick={handleSaveVoice}
              disabled={isSaving}
              size="sm"
              data-ocid="settings-voice-save"
              className="gap-2 flex-1 sm:flex-none"
            >
              {isSaving ? (
                <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
              ) : null}
              Save Voice
            </Button>
          </div>
        </div>
      </SettingsCard>
    </motion.div>
  );
}

export default function SettingsPage() {
  return (
    <ProtectedRoute>
      <Layout>
        <SettingsContent />
      </Layout>
    </ProtectedRoute>
  );
}
