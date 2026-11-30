import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "~shared/lib/api/client";

export type PaymentMethod = "elqr" | "mbank" | "odengi" | "card" | "cash";
export type DonationStatus = "pending" | "confirmed" | "rejected";

export interface DonationSettings {
  enabled: boolean;
  recipientName: string;
  mbankPhone: string;
  odengiPhone: string;
  elqrPayload: string;
  qrImageUrl: string;
  bankDetails: string;
  instructions: string;
}

export interface SectionDonationStats {
  sectionId: number;
  sectionTitle: string;
  supervisor?: string;
  goalAmount: number;
  raisedAmount: number;
  confirmedCount: number;
  pendingAmount: number;
  pendingCount: number;
}

export interface PublicDonation {
  id: number;
  sectionId: number;
  sectionTitle: string;
  donorName: string;
  donorRole?: string;
  donorOrg?: string;
  donorLogoUrl?: string;
  amount: number;
  currency: string;
  message?: string;
  isAnonymous: boolean;
  createdAt: string;
}

export interface DonationSummary {
  totalRaised: number;
  totalConfirmed: number;
  sections: SectionDonationStats[];
  recentDonations: PublicDonation[];
  settings: DonationSettings;
}

export interface AdminDonation {
  id: number;
  sectionId: number;
  sectionTitle: string;
  donorName: string;
  donorRole?: string;
  donorOrg?: string;
  donorLogoUrl?: string;
  donorContact?: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  message?: string;
  isAnonymous: boolean;
  status: DonationStatus;
  createdAt: string;
  confirmedAt?: string;
}

export interface CreateDonationInput {
  sectionId: number;
  donorName: string;
  donorRole?: string;
  donorOrg?: string;
  donorContact?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  message?: string;
  isAnonymous: boolean;
  logoFile?: File | null;
}

export const donationQueryKeys = {
  summary: ["donations", "summary"] as const,
  adminList: (status?: string, sectionId?: number) =>
    ["admin", "donations", status ?? "all", sectionId ?? 0] as const,
};

export function useDonationSummaryQuery() {
  return useQuery({
    queryKey: donationQueryKeys.summary,
    queryFn: () =>
      apiClient.get<DonationSummary>("/donations/summary").then((r) => r.data),
    staleTime: 30_000,
  });
}

export function useCreateDonationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDonationInput) => {
      const fd = new FormData();
      fd.append("sectionId", String(payload.sectionId));
      fd.append("amount", String(payload.amount));
      fd.append("paymentMethod", payload.paymentMethod);
      fd.append("donorName", payload.donorName);
      fd.append("isAnonymous", payload.isAnonymous ? "true" : "false");
      if (payload.donorRole) fd.append("donorRole", payload.donorRole);
      if (payload.donorOrg) fd.append("donorOrg", payload.donorOrg);
      if (payload.donorContact) fd.append("donorContact", payload.donorContact);
      if (payload.paymentReference) fd.append("paymentReference", payload.paymentReference);
      if (payload.message) fd.append("message", payload.message);
      if (payload.logoFile && !payload.isAnonymous) {
        fd.append("logo", payload.logoFile);
      }

      return apiClient
        .post<AdminDonation>("/donations", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        })
        .then((r) => r.data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: donationQueryKeys.summary });
      qc.invalidateQueries({ queryKey: ["admin", "donations"] });
    },
  });
}

export function useAdminDonationsQuery(status?: string, sectionId?: number) {
  return useQuery({
    queryKey: donationQueryKeys.adminList(status, sectionId),
    queryFn: () =>
      apiClient
        .get<AdminDonation[]>("/admin/donations", {
          params: {
            ...(status ? { status } : {}),
            ...(sectionId ? { sectionId } : {}),
          },
        })
        .then((r) => r.data),
  });
}

export function useAdminUpdateDonationStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: DonationStatus }) =>
      apiClient
        .patch<{ id: number; status: DonationStatus }>(`/admin/donations/${id}/status`, { status })
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "donations"] });
      qc.invalidateQueries({ queryKey: donationQueryKeys.summary });
    },
  });
}

export function useAdminDeleteDonationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiClient.delete(`/admin/donations/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "donations"] });
      qc.invalidateQueries({ queryKey: donationQueryKeys.summary });
    },
  });
}

export function useAdminUpdateDonationSettingsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (settings: DonationSettings) =>
      apiClient.put<DonationSettings>("/admin/donations/settings", settings).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: donationQueryKeys.summary });
    },
  });
}

export function useAdminUpdateSectionGoalMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sectionId, goalAmount }: { sectionId: number; goalAmount: number }) =>
      apiClient
        .patch(`/admin/sections/${sectionId}/donation-goal`, { goalAmount })
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: donationQueryKeys.summary });
    },
  });
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  elqr: "ЭлQR",
  mbank: "MBank",
  odengi: "О!Деньги",
  card: "Банк / Карта",
  cash: "Наличные (Оргкомитет)",
};

export function formatSom(amount: number): string {
  return new Intl.NumberFormat("ru-RU").format(amount) + " сом";
}

export function resolveDonationLogoUrl(path?: string): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const apiBase = import.meta.env.VITE_API_URL || "/api";
  if (apiBase.startsWith("http") && path.startsWith("/api/")) {
    return apiBase.replace(/\/api\/?$/, "") + path;
  }
  return path;
}
