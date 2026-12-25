import type { UseFormRegisterReturn } from "react-hook-form";
import { ABSTRACT_MAX, ABSTRACT_MIN } from "../model/types";

interface AbstractInputProps {
  registration: UseFormRegisterReturn;
  length: number;
  error?: string;
}

export function AbstractInput({ registration, length, error }: AbstractInputProps) {
  const isTooLong = length > ABSTRACT_MAX;
  const isEnough = length >= ABSTRACT_MIN && !isTooLong;
  const note = isTooLong
    ? `Сократите на ${length - ABSTRACT_MAX} симв.`
    : isEnough
    ? "Объём подходит"
    : length === 0
    ? `Нужно от ${ABSTRACT_MIN} до ${ABSTRACT_MAX} символов`
    : `Напишите ещё ${ABSTRACT_MIN - length} симв.`;

  return (
    <div id="field-abstract" className="scroll-mt-24">
      <label htmlFor="f-abstract" className="block font-bold mb-2">
        Аннотация
      </label>
      <textarea
        id="f-abstract"
        rows={7}
        aria-invalid={!!error}
        aria-describedby="f-abstract-note"
        placeholder="Какую задачу вы решали, как именно и что получилось"
        {...registration}
        className="field leading-relaxed resize-y"
      />
      <div aria-hidden className="h-1.5 mt-1.5 rounded-full bg-brand/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-[width] ${isTooLong ? "bg-red-600" : isEnough ? "bg-emerald-600" : "bg-gold"}`}
          style={{ width: `${Math.min(100, (length / ABSTRACT_MAX) * 100)}%` }}
        />
      </div>
      <p
        id="f-abstract-note"
        className={`flex justify-between gap-3 text-sm mt-1.5 ${
          isTooLong || error ? "text-red-700 font-semibold" : "text-brand/80"
        }`}
      >
        <span>{note}</span>
        <span className="tabular-nums">
          {length} / {ABSTRACT_MAX}
        </span>
      </p>
    </div>
  );
}
