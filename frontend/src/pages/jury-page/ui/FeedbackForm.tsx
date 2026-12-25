import { useState } from "react";
import { toast } from "sonner";
import { useReviewTalkMutation } from "~entities/talk/api/queries";
import type { Talk } from "~entities/talk/model/types";
import { COMMENT_PRESETS } from "../model/types";

interface FeedbackFormProps {
  talk: Talk;
  type: "needs_revision" | "rejected";
  onDone: () => void;
}

export function FeedbackForm({ talk, type, onDone }: FeedbackFormProps) {
  const [comment, setComment] = useState("");
  const review = useReviewTalkMutation();
  const isRevision = type === "needs_revision";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      toast.error(isRevision ? "Напишите, что исправить" : "Напишите причину");
      return;
    }
    try {
      await review.mutateAsync({ id: talk.id, data: { status: type, juryComment: comment.trim() } });
      toast.success(isRevision ? "Заявка возвращена автору" : "Заявка отклонена");
      onDone();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || "Решение не сохранилось. Попробуйте ещё раз.");
    }
  };

  /** Phrases add up: a work often has more than one problem */
  const addPreset = (text: string) =>
    setComment((old) => (old.includes(text) ? old : [old.trim(), text].filter(Boolean).join("\n")));

  return (
    <form onSubmit={submit} className="flex-1 min-h-0 flex flex-col">
      <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-6">
        <div>
          <label htmlFor="jury-comment" className="font-bold">
            {isRevision ? "Что исправить автору" : "Почему заявка отклонена"}
          </label>
          <textarea
            id="jury-comment"
            data-autofocus
            required
            rows={7}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              isRevision
                ? "Например: в аннотации нет результатов. Добавьте два-три предложения о том, что получилось."
                : "Например: тема не относится ни к одной секции конференции."
            }
            className="field mt-2 leading-relaxed resize-y"
          />
        </div>
        <div>
          <p className="text-sm text-brand/80">Готовые фразы: нажмите, чтобы добавить в текст</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {COMMENT_PRESETS[type].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => addPreset(p.text)}
                title={p.text}
                className="min-h-10 px-4 rounded-full bg-brand/8 hover:bg-brand/15 font-medium text-sm cursor-pointer transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="p-5 sm:px-7 border-t border-brand/15">
        <button
          type="submit"
          disabled={review.isPending}
          className={`btn-brand w-full ${isRevision ? "" : "bg-red-800! hover:bg-red-900!"}`}
        >
          {review.isPending ? "Сохраняем…" : isRevision ? "Вернуть автору" : "Отклонить заявку"}
        </button>
      </div>
    </form>
  );
}
