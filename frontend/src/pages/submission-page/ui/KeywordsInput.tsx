import { useState } from "react";
import { X } from "lucide-react";
import { KEYWORDS_MAX, KEYWORDS_MIN, parseKeywords } from "../model/types";

interface KeywordsInputProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export function KeywordsInput({ value, onChange, error }: KeywordsInputProps) {
  const [text, setText] = useState("");
  const words = parseKeywords(value);

  const add = (raw: string) => {
    const next = [...words];
    for (const word of parseKeywords(raw)) {
      if (!next.some((w) => w.toLowerCase() === word.toLowerCase())) next.push(word);
    }
    setText("");
    if (next.length !== words.length) onChange(next.join(", "));
  };

  const count = words.length;
  const note =
    count < KEYWORDS_MIN
      ? `Нужно от ${KEYWORDS_MIN} до ${KEYWORDS_MAX}, добавлено ${count}`
      : count > KEYWORDS_MAX
      ? `Слишком много: ${count}, оставьте не больше ${KEYWORDS_MAX}`
      : `Добавлено ${count} из ${KEYWORDS_MAX}`;

  return (
    <div id="field-keywords" className="scroll-mt-24">
      <label htmlFor="f-keywords" className="block text-sm font-bold text-[#1a4d3e] mb-1.5">
        Ключевые слова
      </label>
      <div
        className={`flex flex-wrap gap-2 p-2 rounded-xl bg-white border focus-within:border-[#1a4d3e] focus-within:ring-3 focus-within:ring-[#1a4d3e]/15 ${
          error ? "border-red-600" : "border-[#1a4d3e]/30"
        }`}
      >
        {words.map((w) => (
          <span key={w} className="inline-flex items-center gap-1 pl-3 rounded-lg bg-[#1a4d3e]/10 text-[#1a4d3e] text-sm font-semibold max-w-full">
            <span className="truncate">{w}</span>
            <button
              type="button"
              aria-label={`Убрать «${w}»`}
              onClick={() => onChange(words.filter((x) => x !== w).join(", "))}
              className="p-2 rounded-lg hover:bg-[#1a4d3e]/15 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        <input
          id="f-keywords"
          value={text}
          enterKeyHint="done"
          autoComplete="off"
          aria-describedby="f-keywords-note"
          aria-invalid={!!error}
          onChange={(e) => {
            // A separator typed or pasted (also on phones, where keydown is unreliable) adds the word
            if (/[,;\n]/.test(e.target.value)) add(e.target.value);
            else setText(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(text);
            } else if (e.key === "Backspace" && !text && words.length > 0) {
              onChange(words.slice(0, -1).join(", "));
            }
          }}
          onBlur={() => add(text)}
          placeholder={count === 0 ? "Например, нейросети" : "Ещё слово"}
          className="flex-1 min-w-36 px-2 py-1.5 text-base sm:text-sm font-medium text-[#1a4d3e] placeholder:text-[#1a4d3e]/50 bg-transparent focus:outline-none"
        />
      </div>
      <p id="f-keywords-note" className={`text-xs mt-1.5 ${error ? "text-red-700 font-semibold" : "text-[#1a4d3e]/75"}`}>
        {note}. Каждое слово или фразу отделяйте запятой или Enter.
      </p>
    </div>
  );
}
