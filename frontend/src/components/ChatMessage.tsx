import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { MessageRole } from "../types";
import type { AppChatMessage } from "../types";
import { CodeEditorBlock } from "./CodeEditorBlock";

interface ChatMessageProps {
  message: AppChatMessage;
  bubbleStyle?: "rounded" | "sharp" | "minimal";
}

const bubbleRadius: Record<string, string> = {
  rounded: "rounded-2xl",
  sharp: "rounded-lg",
  minimal: "rounded-md",
};

export function ChatMessage({
  message,
  bubbleStyle = "rounded",
}: ChatMessageProps) {
  const isUser = message.role === MessageRole.user;
  const radius = bubbleRadius[bubbleStyle];

  return (
    <div
      className={cn(
        "flex items-start gap-3 fade-in group w-full mb-6",
        isUser ? "flex-row-reverse" : "flex-row",
      )}
      data-ocid="chat-message"
    >
      {/* Avatar Wrapper */}
      <div className="flex flex-col items-center shrink-0">
        <div
          className={cn(
            "w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shadow-sm transition-smooth",
            isUser
              ? "bg-primary/20 border border-primary/30 text-primary group-hover:scale-105"
              : "bg-accent/20 border border-accent/30 text-accent group-hover:scale-105",
          )}
          aria-hidden="true"
        >
          {isUser ? "U" : "✦"}
        </div>
      </div>

      {/* Bubble & Content */}
      <div
        className={cn(
          "flex flex-col gap-1.5 min-w-0 max-w-[85%]",
          isUser ? "items-end" : "items-start",
        )}
      >
        <div
          className={cn(
            "px-5 py-3 shadow-glass transition-smooth overflow-hidden",
            radius,
            isUser
              ? cn(
                "chat-bubble-user text-foreground",
                bubbleStyle === "rounded" && "rounded-tr-none px-4",
              )
              : cn(
                "chat-bubble-assistant text-foreground",
                bubbleStyle === "rounded" && "rounded-tl-none px-5",
              ),
          )}
        >
          {isUser ? (
            <p className="text-sm leading-relaxed">{message.content}</p>
          ) : (
            <div className="prose prose-ZiuroHire max-w-none">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: ({ children }) => (
                    <span className="pro-heading text-xl">{children}</span>
                  ),
                  h2: ({ children }) => (
                    <span className="pro-heading text-lg">{children}</span>
                  ),
                  h3: ({ children }) => (
                    <span className="pro-heading text-base">{children}</span>
                  ),
                  p: ({ children }) => (
                    <p className="pro-text-main mb-3 last:mb-0">{children}</p>
                  ),
                  strong: ({ children }) => (
                    <strong className="pro-keyword">{children}</strong>
                  ),
                  em: ({ children }) => (
                    <em className="pro-hint">{children}</em>
                  ),
                  a: ({ children, href }) => (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pro-link"
                    >
                      {children}
                    </a>
                  ),
                  ul: ({ children }) => (
                    <ul className="pro-list">{children}</ul>
                  ),
                  ol: ({ children }) => (
                    <ol className="pro-list list-decimal pl-5">{children}</ol>
                  ),
                  li: ({ children }) => (
                    <li className="pro-list-item">{children}</li>
                  ),
                  blockquote: ({ children }) => (
                    <blockquote className="pro-blockquote">
                      {children}
                    </blockquote>
                  ),
                  code({ node, inline, className, children, ...props }: any) {
                    const match = /language-(\w+)/.exec(className || "");
                    const codeString = String(children).replace(/\n$/, "");

                    if (!inline && match) {
                      return (
                        <CodeEditorBlock
                          code={codeString}
                          language={match[1]}
                        />
                      );
                    }

                    // Fallback for blocks without language tag but with newlines
                    if (!inline && codeString.includes("\n")) {
                      return (
                        <CodeEditorBlock code={codeString} language="text" />
                      );
                    }

                    return (
                      <code className="pro-code-inline" {...props}>
                        {children}
                      </code>
                    );
                  },
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Timestamp */}
        <span className="text-[10px] text-muted-foreground font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-300 px-1">
          {new Date(message.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      </div>
    </div>
  );
}
