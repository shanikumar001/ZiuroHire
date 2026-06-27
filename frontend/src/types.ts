// ─── Enums (previously imported from ICP backend bindings) ────────────────────

export enum BubbleStyle {
  minimal = "minimal",
  sharp = "sharp",
  rounded = "rounded",
}

export enum MessageRole {
  user = "user",
  assistant = "assistant",
}

export enum Theme {
  dark = "dark",
  light = "light",
}

// ─── Data types ──────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface AppChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: number;
  isStreaming?: boolean;
}

export interface UserPreferences {
  voice: string;
  theme: string;
  fontSize: number;
  bubbleStyle: string;
  voiceEnabled: boolean;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
