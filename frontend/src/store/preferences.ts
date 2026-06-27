import { create } from "zustand";
import { persist } from "zustand/middleware";
import { BubbleStyle, Theme } from "../types";
import type { UserPreferences } from "../types";

interface PreferencesStore {
  preferences: UserPreferences;
  setPreferences: (prefs: UserPreferences) => void;
  updatePreference: <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K],
  ) => void;
}

const defaultPreferences: UserPreferences = {
  voice: "default",
  theme: Theme.dark,
  fontSize: 16,
  bubbleStyle: BubbleStyle.rounded,
  voiceEnabled: true,
};

export const usePreferencesStore = create<PreferencesStore>()(
  persist(
    (set) => ({
      preferences: defaultPreferences,

      setPreferences: (prefs) => set({ preferences: prefs }),

      updatePreference: (key, value) =>
        set((state) => ({
          preferences: { ...state.preferences, [key]: value },
        })),
    }),
    {
      name: "ZiuroHire-preferences",
    },
  ),
);
