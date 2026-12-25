import { formatSom, type SectionDonationStats } from "~features/donations/api/donationsApi";

interface FundListProps {
  sections: SectionDonationStats[];
  selectedId: number;
  onSelect: (id: number) => void;
}

/** All section funds side by side; picking a row fills in the slip */
export function FundList({ sections, selectedId, onSelect }: FundListProps) {
  const richest = Math.max(...sections.map((s) => s.raisedAmount), 1);

  return (
    <section aria-labelledby="funds-title">
      <h2 id="funds-title" className="text-xl font-bold text-[#1a4d3e] mb-3">
        Фонды по секциям
      </h2>
      <ul className="border-b border-[#1a4d3e]/15">
        {sections.map((s) => {
          const selected = s.sectionId === selectedId;
          // With a goal the bar shows progress; without one it compares funds with each other
          const share = Math.min(1, s.raisedAmount / (s.goalAmount > 0 ? s.goalAmount : richest));
          return (
            <li key={s.sectionId} className="border-t border-[#1a4d3e]/15">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(s.sectionId)}
                className={`w-full text-left px-3 -mx-3 box-content py-3.5 rounded-lg cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#1a4d3e] ${
                  selected ? "bg-[#1a4d3e] text-white" : "text-[#1a4d3e] hover:bg-[#1a4d3e]/6"
                }`}
              >
                <span className="flex items-start justify-between gap-4">
                  <span className="text-sm sm:text-[15px] font-semibold leading-snug min-w-0">
                    {s.sectionTitle}
                  </span>
                  <span className="text-right shrink-0 tabular-nums">
                    <span className="block text-sm font-bold whitespace-nowrap">
                      {formatSom(s.raisedAmount)}
                    </span>
                    {s.goalAmount > 0 && (
                      <span className={`block text-xs ${selected ? "text-white/80" : "text-[#1a4d3e]/75"}`}>
                        из {formatSom(s.goalAmount)}
                      </span>
                    )}
                  </span>
                </span>
                {s.raisedAmount > 0 && (
                  <span
                    aria-hidden
                    className={`block h-1.5 mt-2.5 rounded-full ${selected ? "bg-white/20" : "bg-[#1a4d3e]/10"}`}
                  >
                    <span
                      className="block h-full rounded-full bg-[#d4a84b]"
                      style={{ width: `${Math.max(2, share * 100)}%` }}
                    />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
