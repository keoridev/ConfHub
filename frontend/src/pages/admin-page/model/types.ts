import type { Talk } from "~entities/talk/model/types";

export type TalkStatus = Talk["status"];

/** One talk is «Одобрен», a list of them is «Одобрены» */
export const STATUSES: { id: TalkStatus; one: string; many: string; dot: string; ink: string }[] = [
  { id: "pending_review", one: "Ждёт решения", many: "Ждут решения", dot: "bg-gold", ink: "text-gold-ink" },
  { id: "needs_revision", one: "На доработке", many: "На доработке", dot: "bg-orange-600", ink: "text-orange-800" },
  { id: "approved", one: "Одобрен", many: "Одобрены", dot: "bg-emerald-600", ink: "text-emerald-800" },
  { id: "rejected", one: "Отклонён", many: "Отклонены", dot: "bg-red-700", ink: "text-red-800" },
];
export const statusOf = (id: TalkStatus) => STATUSES.find((s) => s.id === id) ?? STATUSES[0];

export const sectionIdOf = (t: Talk) => t.sectionId ?? t.section?.id;
