import { sectionInk } from "~shared/lib";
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
    <section aria-labelledby="funds-title" className="bg-white rounded-2xl overflow-hidden pt-5 sm:pt-8">
      <h2 id="funds-title" className="font-display font-semibold text-2xl tracking-tight text-brand px-5 sm:px-8 mb-4">
        Фонды по секциям
      </h2>
      <ul>
        {sections.map((s) => {
          const selected = s.sectionId === selectedId;
          // With a goal the bar shows progress; without one it compares funds with each other
          const share = Math.min(1, s.raisedAmount / (s.goalAmount > 0 ? s.goalAmount : richest));
          return (
            <li key={s.sectionId} className="border-t border-brand/15">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(s.sectionId)}
                className={`relative w-full text-left px-5 sm:px-8 py-4 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${
                  selected ? "bg-brand text-white" : "text-brand hover:bg-brand/6"
                }`}
              >
                <span aria-hidden className="absolute left-0 inset-y-0 w-1.5" style={{ background: sectionInk({ id: s.sectionId }) }} />
                <span className="flex items-start justify-between gap-4">
                  <span className="font-semibold leading-snug min-w-0">
                    {s.sectionTitle}
                  </span>
                  <span className="text-right shrink-0 tabular-nums">
                    <span className="block font-bold whitespace-nowrap">
                      {formatSom(s.raisedAmount)}
                    </span>
                    {s.goalAmount > 0 && (
                      <span className={`block text-sm ${selected ? "text-white/80" : "text-brand/80"}`}>
                        из {formatSom(s.goalAmount)}
                      </span>
                    )}
                  </span>
                </span>
                {s.raisedAmount > 0 && (
                  <span
                    aria-hidden
                    className={`block h-1.5 mt-2.5 rounded-full ${selected ? "bg-white/20" : "bg-brand/10"}`}
                  >
                    <span
                      className="block h-full rounded-full bg-gold"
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
