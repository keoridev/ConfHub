import { Check } from "lucide-react";
import type { User } from "~entities/talk/model/types";

interface SubmissionHeaderProps {
  user?: User | null;
  createdTalkId: number | null;
  isSubmitted: boolean;
  canSubmit: boolean;
}

const STEPS = ["Данные", "Файл", "Готово"];

export function SubmissionHeader({ user, createdTalkId, isSubmitted, canSubmit }: SubmissionHeaderProps) {
  const current = isSubmitted ? 2 : createdTalkId ? 1 : 0;

  return (
    <div className="space-y-3">
      <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1a4d3e] tracking-tight">
        {canSubmit ? "Подача заявки на доклад" : "Заявки на доклады"}
      </h1>
      {canSubmit && (
        <p className="text-sm sm:text-base text-[#1a4d3e]/80 max-w-2xl leading-relaxed">
          Опишите доклад и приложите файл, если он готов. Заявку рассмотрит жюри выбранной секции.
        </p>
      )}

      {user && canSubmit && (
        <ol className="grid grid-cols-3 gap-2 pt-2 max-w-xl">
          {STEPS.map((label, i) => (
            <li
              key={label}
              aria-current={i === current ? "step" : undefined}
              className={`border-t-4 pt-2 text-sm flex items-center gap-1.5 text-[#1a4d3e] ${
                i <= current ? "border-[#1a4d3e]" : "border-[#1a4d3e]/20"
              } ${i === current ? "font-bold" : ""}`}
            >
              {i < current && <Check aria-label="Пройдено" className="size-4 shrink-0" />}
              {i + 1}. {label}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
