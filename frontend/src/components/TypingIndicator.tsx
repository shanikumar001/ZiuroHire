import { cn } from "@/lib/utils";

interface TypingIndicatorProps {
  className?: string;
}

export function TypingIndicator({ className }: TypingIndicatorProps) {
  return (
    <div
      className={cn("flex items-end gap-3 fade-in", className)}
      aria-label="AI is typing"
      aria-live="polite"
    >
      <div className="w-7 h-7 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center shrink-0">
        <span className="text-xs">✦</span>
      </div>
      <div className="chat-bubble-assistant px-4 py-3 rounded-2xl rounded-bl-sm inline-flex items-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="w-2 h-2 rounded-full bg-accent/70 animate-typing-indicator"
            style={{ animationDelay: `${i * 0.2}s` }}
            aria-hidden="true"
          />
        ))}
      </div>
    </div>
  );
}
