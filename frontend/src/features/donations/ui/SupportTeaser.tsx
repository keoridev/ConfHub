import { Link } from "react-router-dom";
import { pathKeys } from "~shared/lib";
import { useDonationSummaryQuery, formatSom } from "../api/donationsApi";
import { SponsorList } from "./SponsorList";

/** Short invitation on the main page; choosing a section and paying happens on /support */
export function SupportTeaser() {
  const { data: summary } = useDonationSummaryQuery();

  if (!summary?.settings.enabled || summary.sections.length === 0) return null;

  return (
    <section className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-[#1a4d3e] tracking-tight text-balance">
            Поддержите призовой фонд секции
          </h2>
          <p className="text-sm text-[#1a4d3e]/80 leading-relaxed">
            Взнос идёт на призы участникам выбранной секции.
            {summary.totalRaised > 0 && (
              <>
                {" "}
                Уже собрано{" "}
                <strong className="text-[#1a4d3e]">{formatSom(summary.totalRaised)}</strong>.
              </>
            )}
          </p>
        </div>
        <Link
          to={pathKeys.support}
          className="shrink-0 self-start md:self-auto px-6 py-3.5 rounded-2xl bg-[#d4a84b] hover:bg-[#c4983b] text-[#123528] font-black text-sm transition-colors"
        >
          Выбрать секцию и поддержать
        </Link>
      </div>
      <SponsorList donations={summary.recentDonations.slice(0, 6)} />
    </section>
  );
}
