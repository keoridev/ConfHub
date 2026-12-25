import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "~shared/lib/api/client";
import { DEFAULT_PAGE, type ConferencePage } from "../model/page";
import { DEFAULT_SCHEDULE, formatFullDay, isSubmissionOpen, type ScheduleSettings } from "../model/schedule";

const currentKey = ["conferences", "current"] as const;

interface CurrentConference {
  id: number;
  schedule?: ScheduleSettings | null;
  page?: ConferencePage | null;
}

function useCurrentConferenceQuery() {
  return useQuery({
    queryKey: currentKey,
    queryFn: () => apiClient.get<CurrentConference>("/conferences/current").then((res) => res.data),
    staleTime: 1000 * 60 * 5,
  });
}

/** Names, dates, stages and look of the current conference, falling back to the defaults. */
export function useConferencePage() {
  const { data, isLoading } = useCurrentConferenceQuery();
  return { page: data?.page ?? DEFAULT_PAGE, isCustom: Boolean(data?.page), conferenceId: data?.id, isLoading };
}

/** Paints the site in the colours of the conference; index.html applies the remembered theme before the first paint. */
export function useConferenceTheme() {
  const { page, isLoading } = useConferencePage();
  useEffect(() => {
    if (isLoading) return;
    document.documentElement.dataset.theme = page.theme;
    localStorage.setItem("confhub-theme", page.theme);
  }, [page.theme, isLoading]);
}

export function useSaveConferencePageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ conferenceId, page }: { conferenceId: number; page: ConferencePage }) =>
      apiClient.put<ConferencePage>(`/admin/conferences/${conferenceId}/page`, page).then((res) => res.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: currentKey }),
  });
}

/** Timetable of the current conference, falling back to the defaults until an admin saves one. */
export function useScheduleSettingsQuery() {
  const query = useCurrentConferenceQuery();
  const saved = query.data?.schedule;
  // Settings saved earlier may lack newer fields
  const settings = useMemo(
    () => ({ ...DEFAULT_SCHEDULE, ...saved, submissionsUntil: saved?.submissionsUntil || DEFAULT_SCHEDULE.submissionsUntil }),
    [saved]
  );
  return {
    ...query,
    settings,
    isCustom: Boolean(saved),
    conferenceId: query.data?.id,
  };
}

/** Whether new talks are accepted now, and the last day for them in words */
export function useSubmissions() {
  const { settings, isLoading } = useScheduleSettingsQuery();
  return {
    isLoading,
    isOpen: isSubmissionOpen(settings.submissionsUntil),
    until: formatFullDay(settings.submissionsUntil),
  };
}

export function useSaveScheduleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ conferenceId, settings }: { conferenceId: number; settings: ScheduleSettings }) =>
      apiClient
        .put<ScheduleSettings>(`/admin/conferences/${conferenceId}/schedule`, settings)
        .then((res) => res.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: currentKey }),
  });
}
