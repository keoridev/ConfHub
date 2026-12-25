import type { ReactNode } from "react";
import { X } from "lucide-react";
import type { Talk } from "~entities/talk/model/types";
import { useDialog } from "~shared/lib/useDialog";
import { DECISIONS, type Decision } from "../model/types";
import { ApproveForm } from "./ApproveForm";
import { FeedbackForm } from "./FeedbackForm";

interface DecisionPanelProps {
  talk: Talk;
  decision: Decision;
  onClose: () => void;
  onDone: () => void;
}

/** Slides in from the side, so the talk stays in sight while the decision is being filled in */
export function DecisionPanel({ talk, decision, onClose, onDone }: DecisionPanelProps) {
  const ref = useDialog(true, onClose);
  const info = DECISIONS[decision];
  const isMoving = decision === "approved" && talk.status === "approved";

  const header: ReactNode = (
    <>
      <div className="px-5 sm:px-7 pt-5 pb-4 flex items-start justify-between gap-4 border-b border-brand/15">
        <div>
          <h2 className={`font-display font-semibold text-2xl tracking-tight flex items-center gap-2.5 ${info.ink}`}>
            <info.icon aria-hidden className="size-6 shrink-0" strokeWidth={2.5} />
            {isMoving ? "Изменить время и место" : info.title}
          </h2>
          <p className="mt-2 text-brand/85 leading-snug line-clamp-2">{talk.title}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть без сохранения"
          className="size-11 -mr-2 -mt-1 shrink-0 rounded-full hover:bg-brand/10 flex items-center justify-center cursor-pointer"
        >
          <X aria-hidden className="size-6" />
        </button>
      </div>
      <p className="px-5 sm:px-7 py-3 bg-brand/6 text-sm leading-relaxed">
        {isMoving ? "Новое время сразу увидят в программе. Старое место освободится." : info.author}
      </p>
    </>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-brand-deep/45 flex justify-end animate-in fade-in duration-200"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={isMoving ? "Изменить время и место" : info.title}
        className="w-full sm:max-w-lg h-full bg-white text-brand flex flex-col outline-none animate-in slide-in-from-right-12 duration-300"
      >
        {header}
        {decision === "approved" ? (
          <ApproveForm talk={talk} onDone={onDone} />
        ) : (
          <FeedbackForm talk={talk} type={decision} onDone={onDone} />
        )}
      </div>
    </div>
  );
}
