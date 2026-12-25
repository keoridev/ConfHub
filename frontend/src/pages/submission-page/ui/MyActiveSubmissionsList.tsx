import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { Card, Chip } from "@heroui/react";
import type { Talk } from "~entities/talk/model/types";
import { getSectionMeta } from "~shared/lib";

interface MyActiveSubmissionsListProps {
  talks: Talk[];
  canSubmit: boolean;
  onSelectTalk: (talkId: number) => void;
  onDeleteClick: (talk: Talk) => void;
}

export function MyActiveSubmissionsList({
  talks,
  canSubmit,
  onSelectTalk,
  onDeleteClick,
}: MyActiveSubmissionsListProps) {
  if (talks.length === 0) return null;

  return (
    <Card className="border border-[#1a4d3e]/20 bg-white p-4 sm:p-7 rounded-2xl shadow-none space-y-1">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-[#1a4d3e]">Ваши заявки</h2>
        {canSubmit && (
          <button
            type="button"
            onClick={() => document.getElementById("f-title")?.focus()}
            className="text-sm font-bold text-[#1a4d3e] underline underline-offset-4 cursor-pointer py-1"
          >
            Заполнить новую
          </button>
        )}
      </div>
      <div className="divide-y divide-[#1a4d3e]/15">
        {talks.map((t) => {
          const sectionTitle = t.section?.title || "Секция";
          const meta = getSectionMeta(sectionTitle);
          const SectionIcon = meta.icon;

          let statusBadge = (
            <Chip color="default" variant="secondary" className="text-xs">
              Черновик
            </Chip>
          );
          if (t.status === "approved") {
            statusBadge = (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="size-3.5 text-emerald-600" />
                Одобрено жюри
              </span>
            );
          } else if (t.status === "pending_review") {
            statusBadge = (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                <Clock className="size-3.5 text-amber-600" />
                На рассмотрении жюри
              </span>
            );
          } else if (t.status === "needs_revision") {
            statusBadge = (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-orange-50 text-orange-800 border border-orange-200">
                <AlertCircle className="size-3.5 text-orange-600" />
                Требует доработки
              </span>
            );
          } else if (t.status === "rejected") {
            statusBadge = (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200">
                <XCircle className="size-3.5 text-rose-600" />
                Отклонено
              </span>
            );
          }

          return (
            <div
              key={t.id}
              className="py-4 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg text-white"
                    style={{ backgroundColor: meta.bgColor || "#1a4d3e" }}
                  >
                    <SectionIcon className="size-3" />
                    <span className="truncate max-w-[260px]">{meta.shortTitle || sectionTitle}</span>
                  </span>
                  {statusBadge}
                </div>

                <h4 className="text-sm font-bold text-[#1a4d3e] leading-snug line-clamp-2">
                  {t.title}
                </h4>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {t.document && (
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <FileText className="size-3.5 text-[#1a4d3e]" />
                      <span className="truncate max-w-[180px]">{t.document.originalName}</span>
                    </span>
                  )}
                  {t.createdAt && (
                    <span>
                      Подано: {new Date(t.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectTalk(t.id)}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer bg-white border border-[#1a4d3e]/30 text-[#1a4d3e] hover:bg-[#1a4d3e]/6"
                >
                  <ExternalLink className="size-3.5" />
                  <span>Открыть</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteClick(t)}
                  title="Удалить заявку"
                  aria-label={`Удалить заявку «${t.title}»`}
                  className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="size-3.5" />
                  <span className="hidden sm:inline">Удалить</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
