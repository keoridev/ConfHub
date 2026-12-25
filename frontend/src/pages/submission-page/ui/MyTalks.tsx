import { ChevronRight, Trash2 } from "lucide-react";
import type { Talk } from "~entities/talk/model/types";
import { getSectionMeta, sectionInk } from "~shared/lib";
import { formatBishkekDate } from "~shared/lib/bishkekTime";

const STATUS: Record<Talk["status"], { label: string; className: string }> = {
  pending_review: { label: "Ждёт решения жюри", className: "bg-brand/10 text-brand" },
  needs_revision: { label: "Нужно исправить", className: "bg-amber-100 text-amber-950" },
  approved: { label: "В программе", className: "bg-emerald-100 text-emerald-950" },
  rejected: { label: "Отклонена", className: "bg-red-100 text-red-950" },
};

interface MyTalksProps {
  talks: Talk[];
  onOpen: (talkId: number) => void;
  onDelete: (talk: Talk) => void;
}

export function MyTalks({ talks, onOpen, onDelete }: MyTalksProps) {
  return (
    <section aria-label="Ваши заявки">
      <ul className="bg-white rounded-2xl overflow-hidden divide-y divide-brand/12">
        {talks.map((t) => {
          const status = STATUS[t.status] ?? STATUS.pending_review;
          return (
            <li key={t.id} className="relative flex items-center gap-2 pl-5 sm:pl-7 pr-2 sm:pr-4 py-4 hover:bg-brand/4 transition-colors">
              <span
                aria-hidden
                className="absolute left-0 inset-y-0 w-1.5"
                style={{ backgroundColor: sectionInk(t.section ?? { id: t.sectionId }) }}
              />
              <button
                type="button"
                onClick={() => onOpen(t.id)}
                className="flex-1 min-w-0 text-left cursor-pointer after:absolute after:inset-0"
              >
                <span className={`inline-block px-3 py-1 rounded-full text-sm font-bold ${status.className}`}>{status.label}</span>
                <span className="block mt-2 font-display font-semibold text-lg leading-snug tracking-tight break-words">{t.title}</span>
                <span className="block mt-1 text-sm text-brand/80">
                  {getSectionMeta(t.section?.title ?? "").shortTitle}, подана {formatBishkekDate(t.createdAt)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(t)}
                aria-label={`Удалить заявку «${t.title}»`}
                title="Удалить заявку"
                className="relative z-1 size-11 shrink-0 rounded-full flex items-center justify-center cursor-pointer text-brand/75 hover:bg-red-100 hover:text-red-800 transition-colors"
              >
                <Trash2 aria-hidden className="size-5" />
              </button>
              <ChevronRight aria-hidden className="size-6 shrink-0 max-sm:hidden" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
