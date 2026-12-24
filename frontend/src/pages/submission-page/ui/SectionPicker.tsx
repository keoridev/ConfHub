import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { Section } from "~entities/talk/model/types";
import { getSectionMeta } from "~shared/lib";

interface SectionPickerProps {
  sections: Section[];
  value: string;
  onChange: (id: string) => void;
  error?: string;
}

/** The full list while choosing; one line with "Изменить" once a section is picked */
export function SectionPicker({ sections, value, onChange, error }: SectionPickerProps) {
  const [isOpen, setIsOpen] = useState(!value);
  const [search, setSearch] = useState("");
  const changeRef = useRef<HTMLButtonElement>(null);
  const pickedByUser = useRef(false);
  const selected = sections.find((s) => String(s.id) === value);

  // A restored draft or an edited talk sets the value from outside; a reset clears it
  useEffect(() => {
    setIsOpen(!value);
    if (value && pickedByUser.current) {
      pickedByUser.current = false;
      requestAnimationFrame(() => changeRef.current?.focus({ preventScroll: false }));
    }
  }, [value]);

  const q = search.trim().toLowerCase();
  const visible = q
    ? sections.filter((s) => `${s.title} ${s.supervisor || ""}`.toLowerCase().includes(q))
    : sections;

  return (
    <div id="field-sectionId" className="scroll-mt-24">
      <p id="section-label" className="text-sm font-bold text-[#1a4d3e] mb-1.5">
        Секция
      </p>

      {selected && !isOpen ? (
        <div className="flex items-center gap-3 p-3.5 rounded-xl border-2 border-[#1a4d3e] bg-[#1a4d3e]/5">
          <SectionIcon title={selected.title} />
          <div className="min-w-0 flex-1 text-[#1a4d3e]">
            <p className="text-sm font-bold leading-snug">{selected.title}</p>
            {selected.supervisor && (
              <p className="text-xs text-[#1a4d3e]/75 mt-0.5">Ответственный: {selected.supervisor}</p>
            )}
          </div>
          <button
            ref={changeRef}
            type="button"
            onClick={() => setIsOpen(true)}
            className="shrink-0 text-sm font-bold text-[#1a4d3e] underline underline-offset-4 cursor-pointer p-1"
          >
            Изменить
          </button>
        </div>
      ) : (
        <div className={`rounded-xl border bg-white overflow-hidden ${error ? "border-red-600" : "border-[#1a4d3e]/30"}`}>
          <div className="relative border-b border-[#1a4d3e]/15">
            <Search aria-hidden className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#1a4d3e]/50 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                // Enter here must not submit the whole form
                if (e.key === "Enter") e.preventDefault();
              }}
              aria-label="Найти секцию"
              placeholder="Найти по названию или ответственному"
              className="w-full pl-10 pr-4 py-3 text-base sm:text-sm text-[#1a4d3e] placeholder:text-[#1a4d3e]/55 bg-transparent focus:outline-none focus:bg-[#1a4d3e]/4"
            />
          </div>
          <ul aria-labelledby="section-label" className="max-h-96 overflow-y-auto divide-y divide-[#1a4d3e]/10">
            {visible.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={String(s.id) === value}
                  onClick={() => {
                    setSearch("");
                    if (String(s.id) === value) {
                      setIsOpen(false);
                      return;
                    }
                    pickedByUser.current = true;
                    onChange(String(s.id));
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 text-left text-[#1a4d3e] cursor-pointer hover:bg-[#1a4d3e]/6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1a4d3e] ${
                    String(s.id) === value ? "bg-[#1a4d3e]/8" : ""
                  }`}
                >
                  <SectionIcon title={s.title} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-snug">{s.title}</span>
                    {s.supervisor && <span className="block text-xs text-[#1a4d3e]/75 mt-0.5">{s.supervisor}</span>}
                  </span>
                </button>
              </li>
            ))}
            {visible.length === 0 && (
              <li className="px-4 py-6 text-sm text-center text-[#1a4d3e]">
                {q ? "Такой секции нет. Попробуйте другое слово." : "Секции ещё не добавлены."}
              </li>
            )}
          </ul>
        </div>
      )}
      {error && <p className="text-xs text-red-700 font-semibold mt-1.5">{error}</p>}
    </div>
  );
}

function SectionIcon({ title }: { title: string }) {
  const meta = getSectionMeta(title);
  const Icon = meta.icon;
  return (
    <span
      aria-hidden
      className="size-9 rounded-lg flex items-center justify-center text-white shrink-0"
      style={{ backgroundColor: meta.bgColor || "#1a4d3e" }}
    >
      <Icon className="size-4" />
    </span>
  );
}
