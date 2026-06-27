import { useCallback, useEffect, useRef, useState } from "react";
import {
  apiClearChatHistory,
  apiGetChatHistory,
  apiSendChat,
} from "../api/client";
import { useAuthStore } from "../store/auth";
import { type AppChatMessage, MessageRole } from "../types";

const CHAT_HISTORY_KEY = "ZiuroHire-chat-history";

function loadLocalHistory(userId: string): AppChatMessage[] {
  try {
    const raw = localStorage.getItem(`${CHAT_HISTORY_KEY}-${userId}`);
    return raw ? (JSON.parse(raw) as AppChatMessage[]) : [];
  } catch {
    return [];
  }
}

function saveLocalHistory(userId: string, messages: AppChatMessage[]) {
  try {
    localStorage.setItem(
      `${CHAT_HISTORY_KEY}-${userId}`,
      JSON.stringify(messages),
    );
  } catch {
    // ignore storage errors
  }
}

export function useChat() {
  const { token, user, sessionId, setSessionId } = useAuthStore();
  const [messages, setMessages] = useState<AppChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatMode, setChatMode] = useState<"general" | "realtime">("general");
  const initialized = useRef(false);

  // Load chat history from backend on mount, fall back to localStorage
  useEffect(() => {
    if (!user || initialized.current) return;
    initialized.current = true;

    const fetchHistory = async () => {
      if (sessionId) {
        try {
          const result = await apiGetChatHistory(sessionId);
          if (result.messages && result.messages.length > 0) {
            const backendMessages: AppChatMessage[] = result.messages.map(
              (m, i) => ({
                id: `h-${i}-${Date.now()}`,
                role:
                  m.role === "user" ? MessageRole.user : MessageRole.assistant,
                content: m.content,
                timestamp: Date.now() - (result.messages.length - i) * 1000,
              }),
            );
            setMessages(backendMessages);
            saveLocalHistory(user.id, backendMessages);
            return;
          }
        } catch {
          // fall through to localStorage
        }
      }
      // Fallback to localStorage
      const local = loadLocalHistory(user.id);
      setMessages(local);
    };

    fetchHistory();
  }, [user, sessionId]);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!user || !content.trim() || isSending) return;

      const userMsg: AppChatMessage = {
        id: `u-${Date.now()}`,
        role: MessageRole.user,
        content: content.trim(),
        timestamp: Date.now(),
      };

      setMessages((prev) => {
        const updated = [...prev, userMsg];
        saveLocalHistory(user.id, updated);
        return updated;
      });
      setIsTyping(true);
      setIsSending(true);
      setError(null);

      try {
        const result = await apiSendChat(content.trim(), sessionId, chatMode);

        // Store the session ID from the backend so subsequent messages continue the same conversation
        if (result.session_id) {
          setSessionId(result.session_id);
        }

        const assistantMsg: AppChatMessage = {
          id: `a-${Date.now()}`,
          role: MessageRole.assistant,
          content: result.response,
          timestamp: Date.now(),
        };
        setMessages((prev) => {
          const updated = [...prev, assistantMsg];
          saveLocalHistory(user.id, updated);
          return updated;
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Failed to send message";
        setError(msg);
      } finally {
        setIsTyping(false);
        setIsSending(false);
      }
    },
    [user, isSending, sessionId, chatMode, setSessionId],
  );

  const clearHistory = useCallback(async () => {
    if (!user) return;
    try {
      if (sessionId) {
        await apiClearChatHistory(sessionId);
      }
      setMessages([]);
      localStorage.removeItem(`${CHAT_HISTORY_KEY}-${user.id}`);
      // Clear session so next message creates a new conversation
      setSessionId("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to clear history");
    }
  }, [user, sessionId, setSessionId]);

  return {
    messages,
    isTyping,
    isSending,
    error,
    chatMode,
    setChatMode,
    sendMessage,
    clearHistory,
  };
}
