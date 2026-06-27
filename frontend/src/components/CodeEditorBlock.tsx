import { cn } from "@/lib/utils";
import { Editor } from "@monaco-editor/react";
import { Check, Clipboard, Terminal } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

interface CodeEditorBlockProps {
  code: string;
  language?: string;
  className?: string;
}

/**
 * Professional Code Editor Component
 * Uses Monaco Editor for high-quality syntax highlighting and professional dev UI.
 */
export function CodeEditorBlock({
  code,
  language = "javascript",
  className,
}: CodeEditorBlockProps) {
  const { resolvedTheme } = useTheme();
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Ensure themed loading matches resolved theme
  const editorTheme = resolvedTheme === "dark" ? "vs-dark" : "light";

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Estimate lines for height calculation
  const lineCount = code.split("\n").length;
  const height = Math.min(Math.max(lineCount * 19 + 40, 100), 500);

  if (!mounted) {
    return (
      <div className="w-full bg-muted/20 animate-pulse rounded-xl h-32 border border-border/40" />
    );
  }

  return (
    <div
      className={cn(
        "group relative my-5 overflow-hidden rounded-xl border border-border/60 bg-card/60 shadow-glass transition-smooth",
        className,
      )}
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-muted/30 border-b border-border/40">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-primary/70" />
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
            {language}
          </span>
        </div>
        <button
          onClick={handleCopy}
          className={cn(
            "flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-medium transition-smooth",
            copied
              ? "bg-green-500/10 text-green-500"
              : "text-muted-foreground hover:bg-primary/10 hover:text-primary",
          )}
        >
          {copied ? (
            <>
              <Check className="w-3 h-3" />
              Copied!
            </>
          ) : (
            <>
              <Clipboard className="w-3 h-3" />
              Copy Code
            </>
          )}
        </button>
      </div>

      {/* Monaco Editor Container */}
      <div className="relative pt-1">
        <Editor
          height={`${height}px`}
          language={language}
          value={code}
          theme={editorTheme}
          options={{
            readOnly: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            fontSize: 13,
            fontFamily: "var(--font-mono)",
            lineHeight: 1.5,
            padding: { top: 12, bottom: 12 },
            renderLineHighlight: "none",
            contextmenu: false,
            folding: true,
            lineNumbers: "on",
            scrollbar: {
              vertical: "hidden",
              horizontal: "auto",
              useShadows: false,
            },
            overviewRulerBorder: false,
            hideCursorInOverviewRuler: true,
            domReadOnly: true,
          }}
        />
      </div>
    </div>
  );
}
