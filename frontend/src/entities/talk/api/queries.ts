import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "~shared/lib/api/client";
import type { Talk, Section, SectionPrintCover, Room, User } from "../model/types";

export const queryKeys = {
  talks: {
    all: ["talks"] as const,
    byConference: (conferenceId: number, status?: string) =>
      ["talks", "conference", conferenceId, status] as const,
    detail: (id: number) => ["talks", "detail", id] as const,
  },
  sections: { all: ["sections"] as const },
  rooms: { all: ["rooms"] as const },
  auth: { user: ["auth", "user"] as const },
};

export function useLoginMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { login: string; password: string }) =>
      apiClient
        .post<{ user: User; token?: string }>("/auth/login", data)
        .then((res) => res.data),
    onSuccess: (data) => {
      qc.setQueryData(queryKeys.auth.user, data.user);
      if (data.token) {
        apiClient.setToken(data.token);
      }
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
      }
    },
  });
}

export function useRegisterMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      fullName: string;
      login: string;
      password: string;
      groupName?: string;
      participantType?: "student" | "participant";
      position?: string;
      university?: string;
      email?: string;
    }) =>
      apiClient
        .post<{ user: User; token?: string }>("/auth/register", data)
        .then((res) => res.data),
    onSuccess: (data) => {
      qc.setQueryData(queryKeys.auth.user, data.user);
      if (data.token) {
        apiClient.setToken(data.token);
      }
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
      }
    },
  });
}

export function useChangePasswordMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { oldPassword: string; newPassword: string; consent: boolean }) =>
      apiClient
        .post<{ user: User; token?: string }>("/auth/change-password", data)
        .then((res) => res.data),
    onSuccess: (data) => {
      // The old token is revoked after a password change; switch to the new one.
      if (data.token) {
        apiClient.setToken(data.token);
      }
      qc.setQueryData(queryKeys.auth.user, data.user);
      localStorage.setItem("user", JSON.stringify(data.user));
    },
  });
}

export function useCurrentUserQuery() {
  return useQuery({
    queryKey: queryKeys.auth.user,
    queryFn: async (): Promise<User | null> => {
      const token = apiClient.getToken();
      if (!token) {
        const saved = localStorage.getItem("user");
        if (saved) {
          try {
            return JSON.parse(saved) as User;
          } catch {}
        }
        return null;
      }
      try {
        const res = await apiClient.get<User>("/auth/me");
        if (res.data) {
          localStorage.setItem("user", JSON.stringify(res.data));
          return res.data;
        }
      } catch {
        const saved = localStorage.getItem("user");
        if (saved) {
          try {
            return JSON.parse(saved) as User;
          } catch {}
        }
      }
      return null;
    },
    initialData: () => {
      const saved = localStorage.getItem("user");
      if (saved) {
        try {
          return JSON.parse(saved) as User;
        } catch {}
      }
      // Signed in but not remembered: wait for the server instead of acting as a guest
      return apiClient.getToken() ? undefined : null;
    },
    // Show the saved user at once, but check the token with the server right away:
    // an expired token on a phone otherwise looks like a valid session with empty data.
    initialDataUpdatedAt: 0,
    staleTime: 1000 * 60 * 5,
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return () => {
    apiClient.logout();
    qc.setQueryData(queryKeys.auth.user, null);
    qc.removeQueries({ queryKey: queryKeys.auth.user });
  };
}

export function useCreateTalkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      sectionId: number;
      title: string;
      abstract: string;
      speakerName?: string;
      supervisor?: string;
      tags?: string[];
      coAuthors?: string[];
      keywords?: string[];
      authorEmail?: string;
      university?: string;
      gradeOrGroup?: string;
      format?: "offline" | "online";
      meetingUrl?: string;
    }) => apiClient.post<Talk>("/talks", data).then((res) => res.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["talks", "my"] });
      qc.invalidateQueries({ queryKey: queryKeys.talks.all });
    },
  });
}

export function useUpdateTalkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: {
        sectionId?: number;
        title?: string;
        speakerName?: string;
        gradeOrGroup?: string;
        university?: string;
        authorEmail?: string;
        supervisor?: string;
        abstract?: string;
        tags?: string[];
        keywords?: string[];
        coAuthors?: string[];
        format?: "offline" | "online";
        meetingUrl?: string;
      };
    }) =>
      apiClient
        .patch<Talk>(`/my/talks/${id}`, data)
        .then((res) => res.data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: queryKeys.talks.detail(id) });
      qc.invalidateQueries({ queryKey: ["talks", "my"] });
      qc.invalidateQueries({ queryKey: queryKeys.talks.all });
    },
  });
}

export function useUploadDocumentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ talkId, file }: { talkId: number; file: File }) => {
      const formData = new FormData();
      formData.append("file", file);
      return apiClient
        .post(`/talks/${talkId}/document`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        })
        .then((res) => res.data);
    },
    onSuccess: (_, { talkId }) =>
      qc.invalidateQueries({ queryKey: queryKeys.talks.detail(talkId) }),
  });
}

export function useValidateTalkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (talkId: number) =>
      apiClient.post(`/talks/${talkId}/validate`).then((res) => res.data),
    onSuccess: (_, talkId) =>
      qc.invalidateQueries({ queryKey: queryKeys.talks.detail(talkId) }),
  });
}

export function useReviewTalkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      apiClient.patch(`/jury/talks/${id}/review`, data).then((res) => res.data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: queryKeys.talks.detail(id) });
      qc.invalidateQueries({ queryKey: ["talks", "jury-queue"] });
      qc.invalidateQueries({ queryKey: queryKeys.talks.all });
    },
  });
}

export function useSetKeynoteMutation() {
  const qc = useQueryClient();
  return useMutation({
    // Available to both jury and admin. For a scheduled talk the server also resizes its slot
    // and shifts the following talks in the room; `shifted` says how many moved.
    mutationFn: async ({ talkId, isKeynote }: { talkId: number; isKeynote: boolean }) =>
      (
        await apiClient.patch<Talk & { shifted?: number; warning?: string }>(`/jury/talks/${talkId}/keynote`, {
          isKeynote,
        })
      ).data,
    onSuccess: (_, { talkId }) => {
      qc.invalidateQueries({ queryKey: queryKeys.talks.detail(talkId) });
      qc.invalidateQueries({ queryKey: queryKeys.talks.all });
      qc.invalidateQueries({ queryKey: queryKeys.sections.all });
      qc.invalidateQueries({ queryKey: ["talks", "jury-queue"] });
      qc.invalidateQueries({ queryKey: ["talks"] });
    },
  });
}

export function useTalkQuery(id: number) {
  return useQuery({
    queryKey: queryKeys.talks.detail(id),
    queryFn: async () => {
      try {
        const res = await apiClient.get<Talk>(`/talks/${id}`);
        return res.data;
      } catch (err) {
        // The author sees their own talk before it is approved; for a guest that request would end at the sign-in page
        if (!apiClient.getToken()) throw err;
        const res = await apiClient.get<Talk>(`/my/talks/${id}`);
        return res.data;
      }
    },
    enabled: !!id,
    // A talk that does not exist will not appear on the third try
    retry: (count, err: any) => err?.response?.status !== 404 && count < 2,
  });
}

export function useTalksQuery(conferenceId: number = 1, status?: string) {
  return useQuery({
    queryKey: queryKeys.talks.byConference(conferenceId, status),
    queryFn: async () => {
      try {
        const res = await apiClient.get<Talk[]>(`/conferences/${conferenceId}/talks`, {
          params: status ? { status } : undefined,
        });
        return Array.isArray(res.data) ? res.data : [];
      } catch {
        return [];
      }
    },
  });
}

export function useJuryQueueQuery(conferenceId: number = 1, status: string = "pending_review") {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ["talks", "jury-queue", conferenceId, status],
    queryFn: async () => {
      try {
        const res = await apiClient.get<Talk[]>(`/conferences/${conferenceId}/talks`, {
          params: { status },
        });
        return Array.isArray(res.data) ? res.data : [];
      } catch (err: any) {
        if (err?.response?.status === 403) {
          // The token was not accepted (expired or password changed elsewhere):
          // re-check the session so an invalid one ends on the login page.
          qc.invalidateQueries({ queryKey: queryKeys.auth.user });
          return [];
        }
        if (err?.response?.status === 404) {
          return [];
        }
        throw err;
      }
    },
    // New submissions show up without a manual reload
    refetchInterval: 60_000,
  });
}

export function useMyTalksQuery() {
  return useQuery({
    queryKey: ["my", "talks"],
    queryFn: async () => {
      try {
        const res = await apiClient.get<Talk[]>("/my/talks");
        return Array.isArray(res.data) ? res.data : [];
      } catch {
        return [];
      }
    },
  });
}

export function useDeleteMyTalkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/my/talks/${id}`).then((res) => res.data),
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: queryKeys.talks.detail(id) });
      qc.setQueriesData({ queryKey: ["talks"] }, (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.filter((t: any) => t && t.id !== id);
      });
      qc.setQueriesData({ queryKey: ["my"] }, (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.filter((t: any) => t && t.id !== id);
      });
      qc.invalidateQueries({ queryKey: ["talks"] });
      qc.invalidateQueries({ queryKey: ["my"] });
      qc.invalidateQueries({ queryKey: queryKeys.sections.all });
      qc.invalidateQueries({ queryKey: queryKeys.rooms.all });
    },
  });
}

export function useAdminDeleteTalkMutation() {
  const qc = useQueryClient();
  return useMutation({
    // Available to both jury and admin
    mutationFn: async (id: number) => (await apiClient.delete(`/jury/talks/${id}`)).data,
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: queryKeys.talks.detail(id) });
      qc.setQueriesData({ queryKey: ["talks"] }, (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.filter((t: any) => t && t.id !== id);
      });
      qc.setQueriesData({ queryKey: ["my"] }, (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.filter((t: any) => t && t.id !== id);
      });
      qc.invalidateQueries({ queryKey: ["talks"] });
      qc.invalidateQueries({ queryKey: ["my"] });
      qc.invalidateQueries({ queryKey: queryKeys.sections.all });
      qc.invalidateQueries({ queryKey: queryKeys.rooms.all });
    },
  });
}

export function useSectionsQuery() {
  return useQuery({
    queryKey: queryKeys.sections.all,
    queryFn: () =>
      apiClient.get<Section[]>("/sections").then((res) => res.data),
  });
}

export function useSaveSectionPrintCoverMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sectionId, cover }: { sectionId: number; cover: SectionPrintCover }) =>
      apiClient
        .put<Section>(`/admin/sections/${sectionId}/print-cover`, cover)
        .then((res) => res.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.sections.all }),
  });
}

export function useRoomsQuery(conferenceId: number = 1) {
  return useQuery({
    queryKey: queryKeys.rooms.all,
    queryFn: () =>
      apiClient
        .get<Room[]>(`/rooms?conferenceId=${conferenceId}`)
        .then((res) => res.data),
  });
}

export function useAIResultQuery(talkId: number) {
  return useQuery({
    queryKey: ["talks", "ai-result", talkId] as const,
    queryFn: () =>
      apiClient
        .get(`/talks/${talkId}/ai-result`)
        .then((res) => res.data),
    enabled: !!talkId,
    retry: false,
  });
}

export function useJuryTalkQuery(talkId: number) {
  return useQuery({
    queryKey: ["talks", "jury-detail", talkId] as const,
    queryFn: () =>
      apiClient
        .get<Talk>(`/jury/talks/${talkId}`)
        .then((res) => res.data),
    enabled: !!talkId,
  });
}
