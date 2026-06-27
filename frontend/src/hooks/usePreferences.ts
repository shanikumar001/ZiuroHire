import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { apiGetPreferences, apiUpdatePreferences } from "../api/client";
import { useAuthStore } from "../store/auth";
import { usePreferencesStore } from "../store/preferences";
import type { UserPreferences } from "../types";

export function usePreferences() {
  const { token } = useAuthStore();
  const { preferences, setPreferences } = usePreferencesStore();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["preferences", token],
    queryFn: async () => {
      if (!token) return null;
      try {
        const prefs = await apiGetPreferences(token);
        const mapped: UserPreferences = {
          voice: prefs.voice,
          theme: prefs.theme,
          fontSize: prefs.fontSize,
          bubbleStyle: prefs.bubbleStyle,
          voiceEnabled: (prefs as any).voiceEnabled ?? true,
        };
        setPreferences(mapped);
        return mapped;
      } catch {
        return null;
      }
    },
    enabled: !!token,
    staleTime: 1000 * 60 * 5,
  });

  const mutation = useMutation({
    mutationFn: async (prefs: UserPreferences) => {
      if (!token) throw new Error("Not authenticated");
      return apiUpdatePreferences(token, {
        voice: prefs.voice,
        theme: prefs.theme,
        fontSize: prefs.fontSize,
        bubbleStyle: prefs.bubbleStyle,
      });
    },
    onSuccess: (data) => {
      const prefs: UserPreferences = {
        voice: data.voice,
        theme: data.theme,
        fontSize: data.fontSize,
        bubbleStyle: data.bubbleStyle,
        voiceEnabled: (data as any).voiceEnabled ?? true,
      };
      setPreferences(prefs);
      queryClient.invalidateQueries({ queryKey: ["preferences"] });
    },
  });

  const savePreferences = useCallback(
    (prefs: UserPreferences) => {
      setPreferences(prefs);
      mutation.mutate(prefs);
    },
    [mutation, setPreferences],
  );

  return {
    preferences,
    isLoading: query.isLoading,
    isSaving: mutation.isPending,
    error: query.error || mutation.error,
    savePreferences,
  };
}
