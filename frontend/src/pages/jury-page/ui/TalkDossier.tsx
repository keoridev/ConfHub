import { useState } from "react";
import { ArrowLeft, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useScheduleSettingsQuery } from "~entities/conference";
import { useAdminDeleteTalkMutation, useSetKeynoteMutation } from "~entities/talk/api/queries";
import type { Talk } from "~entities/talk/model/types";
import { TalkContent } from "~entities/talk/ui/TalkContent";
import { sectionInk } from "~shared/lib";
import { ConfirmDeleteTalkModal } from "~shared/ui";
import { DECISIONS, type Decision } from "../model/types";

interface TalkDossierProps {
  talk: Talk;
  onDecide: (decision: Decision) => void;
  onBack: () => void;
  onDeleted: () => void;
}

export function TalkDossier({ talk, onDecide, onBack, onDeleted }: TalkDossierProps) {
  const { settings } = useScheduleSettingsQuery();
  const keynote = useSetKeynoteMutation();
  const remove = useAdminDeleteTalkMutation();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const toggleKeynote = async () => {
    try {
      const next = !talk.isKeynote;
      const res = await keynote.mutateAsync({ talkId: talk.id, isKeynote: next });
      toast.success(next ? `Теперь это ключевой доклад, ${settings.keynoteMinutes} минут` : "Доклад больше не ключевой");
      if (res.shifted) toast.info(`Следующие доклады в аудитории сдвинуты: ${res.shifted}`);
      if (res.warning) toast.warning(res.warning);
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || "Не получилось. Попробуйте ещё раз.");
    }
  };

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(talk.id);
      toast.success("Заявка удалена");
      setIsDeleteOpen(false);
      onDeleted();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || "Заявка не удалилась. Попробуйте ещё раз.");
    }
  };

  return (
    <article className="bg-white rounded-2xl text-brand" aria-labelledby="dossier-title">
      <div className="p-5 sm:p-8">
        <button
          type="button"
          onClick={onBack}
          className="lg:hidden mb-4 -ml-1 min-h-11 flex items-center gap-2 font-semibold cursor-pointer"
        >
          <ArrowLeft aria-hidden className="size-5" />
          К списку
        </button>

        <p className="font-semibold leading-snug" style={{ color: sectionInk(talk.section ?? { id: talk.sectionId }) }}>
          {talk.section?.title ?? "Без секции"}
        </p>
        <h2 id="dossier-title" className="mt-2 font-display font-semibold text-2xl sm:text-3xl tracking-tight leading-tight text-pretty break-words">
          {talk.title}
        </h2>
        <TalkContent talk={talk} />

        <div className="mt-10 pt-4 border-t border-brand/12 flex flex-wrap gap-x-6 gap-y-1">
          <button
            type="button"
            onClick={toggleKeynote}
            disabled={keynote.isPending}
            className="min-h-11 font-semibold flex items-center gap-2 cursor-pointer hover:underline underline-offset-4"
          >
            <Star aria-hidden className={`size-4 ${talk.isKeynote ? "fill-current text-gold-strong" : ""}`} />
            {talk.isKeynote ? "Убрать из ключевых" : "Сделать ключевым докладом"}
          </button>
          <button
            type="button"
            onClick={() => setIsDeleteOpen(true)}
            className="min-h-11 font-semibold text-red-800 flex items-center gap-2 cursor-pointer hover:underline underline-offset-4"
          >
            <Trash2 aria-hidden className="size-4" />
            Удалить заявку
          </button>
        </div>
      </div>

      <DecisionBar status={talk.status} onDecide={onDecide} />

      <ConfirmDeleteTalkModal
        isOpen={isDeleteOpen}
        talkTitle={talk.title}
        speakerName={talk.speakerName}
        sectionTitle={talk.section?.title}
        isPending={remove.isPending}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={confirmDelete}
      />
    </article>
  );
}

/** Always in reach at the bottom of the screen; above the section bar on a phone */
function DecisionBar({ status, onDecide }: { status: Talk["status"]; onDecide: (d: Decision) => void }) {
  return (
    <div className="sticky bottom-[var(--tabbar,0px)] z-10 bg-white border-t border-brand/15 rounded-b-2xl p-3 sm:px-8 sm:py-4 flex gap-2 sm:gap-3 shadow-[0_-12px_24px_-16px_rgb(0_0_0/20%)]">
      {(["approved", "needs_revision", "rejected"] as const)
        .filter((d) => d === "approved" || d !== status)
        .map((d) => {
          const { icon: Icon, button, ink } = DECISIONS[d];
          return (
            <button
              key={d}
              type="button"
              onClick={() => onDecide(d)}
              className={`${d === "approved" ? "btn-gold" : `btn-line ${ink}`} flex-1 px-2! sm:px-5! max-sm:text-sm max-sm:gap-1.5!`}
            >
              <Icon aria-hidden className="size-5 shrink-0 max-[380px]:hidden" strokeWidth={2.5} />
              {d === "approved" && status === "approved" ? "Изменить время" : button}
            </button>
          );
        })}
    </div>
  );
}
