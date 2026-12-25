import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useScheduleSettingsQuery } from "~entities/conference";
import { useAdminDeleteTalkMutation, useSetKeynoteMutation } from "~entities/talk/api/queries";
import type { Talk } from "~entities/talk/model/types";
import { TalkContent } from "~entities/talk/ui/TalkContent";
import { pathKeys, sectionInk } from "~shared/lib";
import { apiError } from "~shared/lib/apiError";
import { ConfirmDeleteTalkModal, Dialog } from "~shared/ui";
import { statusOf } from "../model/types";

/** The talk in full with everything an admin can do to it */
export function TalkWindow({ talk, onClose }: { talk: Talk; onClose: () => void }) {
  const { settings } = useScheduleSettingsQuery();
  const keynote = useSetKeynoteMutation();
  const remove = useAdminDeleteTalkMutation();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const status = statusOf(talk.status);
  const link = "min-h-11 font-semibold flex items-center gap-2 cursor-pointer hover:underline underline-offset-4";

  const toggleKeynote = async () => {
    const next = !talk.isKeynote;
    try {
      const res = await keynote.mutateAsync({ talkId: talk.id, isKeynote: next });
      toast.success(next ? `Теперь это ключевой доклад, ${settings.keynoteMinutes} минут` : "Доклад больше не ключевой");
      if (res.shifted) toast.info(`Следующие доклады в аудитории сдвинуты: ${res.shifted}`);
      if (res.warning) toast.warning(res.warning);
    } catch (err) {
      toast.error(apiError(err, "Не получилось. Попробуйте ещё раз."));
    }
  };

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(talk.id);
      toast.success("Доклад удалён");
      onClose();
    } catch (err) {
      toast.error(apiError(err, "Доклад не удалился. Попробуйте ещё раз."));
    }
  };

  return (
    <>
      <Dialog
        title={talk.title}
        isWide
        onClose={onClose}
        footer={
          <Link to={`${pathKeys.jury}?status=${talk.status}&talk=${talk.id}`} className="btn-gold">
            {talk.status === "pending_review" ? "Принять решение" : talk.status === "approved" ? "Изменить время или решение" : "Изменить решение"}
          </Link>
        }
      >
        <p className="flex flex-wrap gap-x-5 gap-y-1 font-semibold">
          <span className={`flex items-center gap-2 ${status.ink}`}>
            <span aria-hidden className={`size-2.5 rounded-full ${status.dot}`} />
            {status.one}
          </span>
          <span style={{ color: sectionInk(talk.section ?? { id: talk.sectionId }) }}>{talk.section?.title ?? "Без секции"}</span>
        </p>
        <div className="mt-4 flex flex-wrap gap-x-7 border-y border-brand/12 py-1">
          <Link to={pathKeys.talk.build(String(talk.id))} className={link}>
            <ExternalLink aria-hidden className="size-4" />
            Страница доклада
          </Link>
          <button type="button" onClick={toggleKeynote} disabled={keynote.isPending} className={link}>
            <Star aria-hidden className={`size-4 ${talk.isKeynote ? "fill-current text-gold-strong" : ""}`} />
            {talk.isKeynote ? "Убрать из ключевых" : "Сделать ключевым"}
          </button>
          <button type="button" onClick={() => setIsDeleteOpen(true)} className={`${link} text-red-800`}>
            <Trash2 aria-hidden className="size-4" />
            Удалить
          </button>
        </div>
        <TalkContent talk={talk} />
      </Dialog>
      <ConfirmDeleteTalkModal
        isOpen={isDeleteOpen}
        talkTitle={talk.title}
        speakerName={talk.speakerName}
        sectionTitle={talk.section?.title}
        isPending={remove.isPending}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
