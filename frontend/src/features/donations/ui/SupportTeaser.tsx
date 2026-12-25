import { Link } from "react-router-dom";
import { pathKeys } from "~shared/lib";
import { Block } from "~shared/ui";
import { useDonationSummaryQuery, formatSom } from "../api/donationsApi";
import { SponsorList } from "./SponsorList";

/** Short invitation on the main page; choosing a section and paying happens on /support */
export function SupportTeaser() {
  const { data: summary } = useDonationSummaryQuery();

  if (!summary?.settings.enabled || summary.sections.length === 0) return null;

  return (
    <Block title="Призовой фонд" note="Взнос идёт на призы участникам той секции, которую вы выберете.">
      <div className="flex flex-wrap items-end justify-between gap-6">
        {summary.totalRaised > 0 && (
          <p className="text-brand/80">
            Уже собрано
            <strong className="block font-display font-semibold text-4xl tracking-tight text-brand">
              {formatSom(summary.totalRaised)}
            </strong>
          </p>
        )}
        <Link to={pathKeys.support} viewTransition className="btn-gold">
          Выбрать секцию и поддержать
        </Link>
      </div>
      <div className="mt-8 empty:hidden">
        <SponsorList donations={summary.recentDonations.slice(0, 6)} />
      </div>
    </Block>
  );
}
