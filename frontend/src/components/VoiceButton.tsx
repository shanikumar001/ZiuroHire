import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";

interface VoiceButtonProps {
  isListening: boolean;
  isSpeaking?: boolean;
  onToggleListen: () => void;
  onStopSpeaking?: () => void;
  disabled?: boolean;
  className?: string;
}

export function VoiceButton({
  isListening,
  isSpeaking = false,
  onToggleListen,
  onStopSpeaking,
  disabled = false,
  className,
}: VoiceButtonProps) {
  if (isSpeaking && onStopSpeaking) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onStopSpeaking}
        className={cn(
          "relative h-9 w-9 rounded-xl text-accent hover:bg-accent/10 transition-smooth",
          className,
        )}
        aria-label="Stop speaking"
        data-ocid="voice-stop-btn"
      >
        <VolumeX className="w-4 h-4" />
      </Button>
    );
  }

  if (isSpeaking) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled
        className={cn(
          "relative h-9 w-9 rounded-xl text-accent opacity-60",
          className,
        )}
        aria-label="AI is speaking"
        data-ocid="voice-speaking-btn"
      >
        <Volume2 className="w-4 h-4 animate-pulse" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onToggleListen}
      disabled={disabled}
      className={cn(
        "relative h-9 w-9 rounded-xl transition-smooth",
        isListening
          ? "bg-destructive/15 text-destructive hover:bg-destructive/20 border border-destructive/30"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
        className,
      )}
      aria-label={isListening ? "Stop listening" : "Start voice input"}
      aria-pressed={isListening}
      data-ocid="voice-mic-btn"
    >
      {isListening ? (
        <>
          <MicOff className="w-4 h-4" />
          <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-destructive rounded-full animate-pulse" />
        </>
      ) : (
        <Mic className="w-4 h-4" />
      )}
    </Button>
  );
}
