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
      <label htmlFor="f-abstract" className="block text-sm font-bold text-[#1a4d3e] mb-1.5">
        Аннотация
      </label>
      <textarea
        id="f-abstract"
        rows={6}
        aria-invalid={!!error}
        aria-describedby="f-abstract-note"
        placeholder="Цель исследования, метод и главный результат"
        {...registration}
        className={`w-full p-4 rounded-xl bg-white border text-base sm:text-sm text-[#1a4d3e] placeholder:text-[#1a4d3e]/50 leading-relaxed resize-y focus:outline-none focus:border-[#1a4d3e] focus:ring-3 focus:ring-[#1a4d3e]/15 ${
          error ? "border-red-600" : "border-[#1a4d3e]/30"
        }`}
      />
      <div aria-hidden className="h-1.5 mt-1.5 rounded-full bg-[#1a4d3e]/10 overflow-hidden">
        <div
          className={`h-full rounded-full ${isTooLong ? "bg-red-600" : isEnough ? "bg-emerald-600" : "bg-[#d4a84b]"}`}
          style={{ width: `${Math.min(100, (length / ABSTRACT_MAX) * 100)}%` }}
        />
      </div>
      <p
        id="f-abstract-note"
        className={`flex justify-between gap-3 text-xs mt-1.5 ${
          isTooLong || error ? "text-red-700 font-semibold" : "text-[#1a4d3e]/75"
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
