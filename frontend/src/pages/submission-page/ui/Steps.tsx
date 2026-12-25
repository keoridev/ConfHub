import { Check } from "lucide-react";

const STEPS = ["Описание", "Файл", "Решение жюри"];

export function Steps({ current }: { current: number }) {
  return (
    <ol className="mt-6 flex items-center gap-2 sm:gap-4 max-w-2xl">
      {STEPS.map((label, i) => (
        <li
          key={label}
          aria-current={i === current ? "step" : undefined}
          className={`flex items-center gap-2 sm:gap-4 ${i > 0 ? "flex-1" : ""}`}
        >
          {i > 0 && (
            <span aria-hidden className="relative h-0.5 flex-1 min-w-3 bg-brand/20 rounded-full overflow-hidden">
              <span
                className={`absolute inset-0 bg-brand origin-left transition-transform duration-500 ${
                  i <= current ? "" : "scale-x-0"
                }`}
              />
            </span>
          )}
          <span
            className={`size-8 shrink-0 rounded-full flex items-center justify-center font-bold transition-colors duration-300 ${
              i < current ? "bg-brand text-white" : i === current ? "bg-gold text-brand-deep" : "bg-brand/12"
            }`}
          >
            {i < current ? <Check aria-label="Пройдено" className="size-5" strokeWidth={3} /> : i + 1}
          </span>
          <span className={`whitespace-nowrap ${i === current ? "font-bold" : "max-sm:sr-only"}`}>{label}</span>
        </li>
      ))}
    </ol>
  );
}
