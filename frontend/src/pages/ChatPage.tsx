import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import {
  BotMessageSquare,
  ChevronDown,
  Globe,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { ChatMessage } from "../components/ChatMessage";
import { Layout } from "../components/Layout";
import { ChatSkeleton } from "../components/LoadingSkeleton";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { TypingIndicator } from "../components/TypingIndicator";
import { VoiceButton } from "../components/VoiceButton";
import { useChat } from "../hooks/useChat";
import { useVoice } from "../hooks/useVoice";
import { useAuthStore } from "../store/auth";
import { usePreferencesStore } from "../store/preferences";
import { BubbleStyle } from "../types";

function bubbleStyleKey(style: string): "rounded" | "sharp" | "minimal" {
  if (style === BubbleStyle.sharp) return "sharp";
  if (style === BubbleStyle.minimal) return "minimal";
  return "rounded";
}

const STARTER_PROMPTS = [
  "Write a poem about the stars",
  "Explain quantum computing simply",
  "Help me plan a productive week",
  "Give me a creative project idea",
];

function ChatContent() {
  const { user } = useAuthStore();
  const {
    messages,
    isTyping,
    isSending,
    error,
    chatMode,
    setChatMode,
    sendMessage,
    clearHistory,
  } = useChat();
  const { isListening, isSpeaking, speechToText, textToSpeech, stopSpeaking } =
    useVoice();
  const { preferences } = usePreferencesStore();

  const [input, setInput] = useState("");
  const [isInitializing, setIsInitializing] = useState(true);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prevMessageCountRef = useRef(0);

  // Simulate init skeleton
  useEffect(() => {
    const t = setTimeout(() => setIsInitializing(false), 600);
    return () => clearTimeout(t);
  }, []);

  // Auto-scroll when new messages arrive
  useLayoutEffect(() => {
    if (messages.length > prevMessageCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      prevMessageCountRef.current = messages.length;
    }
  }, [messages.length]);

  // Auto-scroll when typing indicator appears
  useLayoutEffect(() => {
    if (isTyping) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [isTyping]);

  // Show/hide scroll-to-bottom button
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const handler = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      setShowScrollBtn(scrollHeight - scrollTop - clientHeight > 100);
    };
    el.addEventListener("scroll", handler);
    return () => el.removeEventListener("scroll", handler);
  }, []);

  // Show error as toast
  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  // TTS: auto-speak latest AI response whenever a new assistant message arrives
  const lastSpokenIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (messages.length === 0 || !preferences.voiceEnabled) return;
    const last = messages[messages.length - 1];
    if (last.role !== "assistant") return;
    if (lastSpokenIdRef.current === last.id) return;
    lastSpokenIdRef.current = last.id;
    const voiceIndex = preferences.voice === "default" ? 0 : 1;
    textToSpeech(last.content, voiceIndex);
  }, [messages, preferences.voice, preferences.voiceEnabled, textToSpeech]);

  // Auto-resize textarea
  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    resizeTextarea();
  };

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || isSending) return;
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    textareaRef.current?.focus();
    await sendMessage(text);
  }, [input, isSending, sendMessage]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleVoiceToggle = () => {
    speechToText((transcript) => {
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setTimeout(resizeTextarea, 0);
    });
  };

  const handleClearHistory = async () => {
    if (!clearConfirm) {
      setClearConfirm(true);
      toast.info("Click again to confirm clearing chat history");
      setTimeout(() => setClearConfirm(false), 3000);
      return;
    }
    setClearConfirm(false);
    await clearHistory();
    toast.success("Chat history cleared");
  };

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const bubbleStyle = bubbleStyleKey(preferences.bubbleStyle);

  const fontSizeClass =
    preferences.fontSize <= 14
      ? "text-sm"
      : preferences.fontSize >= 18
        ? "text-lg"
        : "text-base";

  return (
    <div className="flex flex-col h-full relative ">
      {/* Chat header */}
      <div
        className="absolute items-center justify-between px-4 py-3 shrink-0 max-w-[300px]"
        data-ocid="chat-header"
      >
        {/* <div className="flex items-center gap-2.5 min-w-0">
          <SidebarTrigger className="flex md:hidden mr-1" />
          <div className="relative shrink-0">
            <div className="w-8 h-8 rounded-xl bg-accent/20 border border-accent/30 flex items-center justify-center">
              <BotMessageSquare className="w-4 h-4 text-accent" />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[--color-online] border-2 border-card" />
          </div>
          <div className="min-w-0">
            <p className="font-display font-semibold text-sm text-foreground truncate leading-tight">
              ZiuroHire AI
            </p>
            <p className="text-[10px] text-muted-foreground leading-tight">
              {isTyping ? (
                <span className="text-accent animate-pulse">typing…</span>
              ) : isSpeaking ? (
                <span className="text-accent animate-pulse">speaking…</span>
              ) : (
                `Hello, ${user?.name ?? "there"} 👋`
              )}
            </p>
          </div>
        </div> */}

        <div className="flex items-center gap-2">
          {/* Chat Mode Toggle */}
          <div
            className="flex items-center rounded-xl border border-border/60 bg-background/60 p-0.5"
            data-ocid="chat-mode-toggle"
          >
            <button
              type="button"
              onClick={() => setChatMode("general")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-smooth",
                chatMode === "general"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
              title="General Chat — Pure AI, no web search"
            >
              <Sparkles className="w-3 h-3" />
              General
            </button>
            <button
              type="button"
              onClick={() => setChatMode("realtime")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-smooth",
                chatMode === "realtime"
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
              title="Realtime Chat — With live web search (Tavily)"
            >
              <Globe className="w-3 h-3" />
              Realtime
            </button>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleClearHistory}
            disabled={messages.length === 0 && !clearConfirm}
            className={cn(
              "h-8 w-8 rounded-xl transition-smooth",
              clearConfirm
                ? "text-destructive bg-destructive/10 border border-destructive/30 animate-pulse"
                : "text-muted-foreground hover:text-destructive hover:bg-destructive/10",
            )}
            aria-label={
              clearConfirm ? "Confirm clear history" : "Clear chat history"
            }
            title={
              clearConfirm ? "Click again to confirm" : "Clear chat history"
            }
            data-ocid="chat-clear-btn"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Messages area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overscroll-contain px-3 md:px-6 scroll-smooth"
        data-ocid="chat-messages"
      >
        {isInitializing ? (
          <ChatSkeleton />
        ) : messages.length === 0 ? (
          <EmptyState
            userName={user?.name}
            onPromptClick={(prompt) => {
              setInput(prompt);
              textareaRef.current?.focus();
              setTimeout(resizeTextarea, 0);
            }}
          />
        ) : (
          <div
            className={`max-w-2xl mx-auto py-4 flex flex-col gap-3 ${fontSizeClass}`}
          >
            <AnimatePresence initial={false}>
              {messages.map((msg, i) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.25,
                    ease: [0.4, 0, 0.2, 1],
                    delay: i < 4 ? i * 0.04 : 0,
                  }}
                >
                  <ChatMessage message={msg} bubbleStyle={bubbleStyle} />
                </motion.div>
              ))}
            </AnimatePresence>

            <AnimatePresence>
              {isTyping && (
                <motion.div
                  key="typing"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.2 }}
                >
                  <TypingIndicator />
                </motion.div>
              )}
            </AnimatePresence>

            <div ref={bottomRef} className="h-1" aria-hidden="true" />
          </div>
        )}
      </div>

      {/* Scroll-to-bottom button */}
      <AnimatePresence>
        {showScrollBtn && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.8, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 8 }}
            transition={{ duration: 0.2 }}
            onClick={scrollToBottom}
            className={cn(
              "absolute bottom-24 right-4 z-10",
              "w-9 h-9 rounded-full bg-card border border-border/60 shadow-md",
              "flex items-center justify-center",
              "text-muted-foreground hover:text-foreground transition-smooth",
            )}
            aria-label="Scroll to bottom"
            data-ocid="scroll-to-bottom-btn"
          >
            <ChevronDown className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Input bar */}
      <div
        className="shrink-0 bg-card/80 backdrop-blur-md border-t border-border/50 px-3 py-3 md:px-6"
        data-ocid="input-bar"
      >
        <div className="max-w-2xl mx-auto">
          <div
            className={cn(
              "flex items-end gap-2 rounded-2xl",
              "bg-background/80 border border-border/60",
              "px-3 py-2",
              "focus-within:border-accent/50 focus-within:ring-1 focus-within:ring-accent/20",
              "transition-smooth",
            )}
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder={
                chatMode === "realtime"
                  ? "Ask anything with live web search… (Enter to send)"
                  : "Message ZiuroHire… (Enter to send, Shift+Enter for newline)"
              }
              rows={1}
              disabled={isSending}
              className={cn(
                "flex-1 resize-none bg-transparent text-sm text-foreground",
                "placeholder:text-muted-foreground outline-none",
                "min-h-[36px] max-h-36 py-1 leading-relaxed",
              )}
              aria-label="Chat message input"
              data-ocid="chat-input"
            />
            <div className="flex items-center gap-1 pb-0.5 shrink-0">
              <VoiceButton
                isListening={isListening}
                isSpeaking={isSpeaking}
                onToggleListen={handleVoiceToggle}
                onStopSpeaking={stopSpeaking}
                disabled={isSending}
              />
              <Button
                type="button"
                size="icon"
                onClick={handleSend}
                disabled={!input.trim() || isSending}
                className={cn(
                  "h-9 w-9 rounded-xl shrink-0 transition-smooth",
                  chatMode === "realtime"
                    ? "bg-accent hover:bg-accent/90 text-accent-foreground"
                    : "bg-primary hover:bg-primary/90 text-primary-foreground",
                  "disabled:opacity-40",
                )}
                aria-label="Send message"
                data-ocid="chat-send-btn"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground text-center mt-1.5">
            {chatMode === "realtime" ? (
              <>
                <Globe className="w-3 h-3 inline mr-1 -mt-0.5" />
                Realtime mode — responses include live web search results
              </>
            ) : (
              "ZiuroHire can make mistakes. Verify important information."
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ─── Empty State ─────────────────────────────────────────────────────────── */

function EmptyState({
  userName,
  onPromptClick,
}: {
  userName?: string;
  onPromptClick: (p: string) => void;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center text-center min-h-[65vh] gap-8 px-4 py-12"
      data-ocid="chat-empty-state"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.88 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
        className="flex flex-col items-center gap-4"
      >
        {/* Logo glow */}
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-accent/25 blur-3xl scale-150 opacity-70 animate-pulse" />
          <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-accent/30 to-primary/20 border border-accent/30 shadow-lg flex items-center justify-center">
            <BotMessageSquare className="w-8 h-8 text-accent" />
          </div>
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold text-foreground">
            {userName ? `Hello, ${userName} 👋` : "Welcome to ZiuroHire"}
          </h2>
          <p className="text-sm text-muted-foreground max-w-[280px]">
            Your futuristic AI assistant is ready. Ask me anything or start with
            a suggestion.
          </p>
        </div>
      </motion.div>

      {/* Starter prompts */}
      <motion.div
        className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-sm"
        initial="hidden"
        animate="visible"
        variants={{
          visible: {
            transition: { staggerChildren: 0.08, delayChildren: 0.25 },
          },
          hidden: {},
        }}
        data-ocid="prompt-suggestions"
      >
        {STARTER_PROMPTS.map((prompt) => (
          <motion.button
            key={prompt}
            type="button"
            variants={{
              hidden: { opacity: 0, y: 10 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.3 } },
            }}
            whileHover={{ scale: 1.02, transition: { duration: 0.15 } }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onPromptClick(prompt)}
            className={cn(
              "text-left px-4 py-3 rounded-xl",
              "bg-card/70 border border-border/60",
              "hover:border-accent/40 hover:bg-accent/5",
              "text-sm text-muted-foreground hover:text-foreground",
              "transition-smooth backdrop-blur-sm",
            )}
            data-ocid="prompt-suggestion"
          >
            {prompt}
          </motion.button>
        ))}
      </motion.div>
    </div>
  );
}

/* ─── Page ────────────────────────────────────────────────────────────────── */

export default function ChatPage() {
  return (
    <ProtectedRoute>
      <Layout fullHeight>
        <div className="relative flex-1 overflow-hidden">
          <ChatContent />
        </div>
      </Layout>
    </ProtectedRoute>
  );
}
