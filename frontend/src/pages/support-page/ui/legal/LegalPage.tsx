import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { pathKeys } from "~shared/lib";
import { useDonationSummaryQuery, type DonationSettings } from "~features/donations/api/donationsApi";

/** Frame for the offer and the privacy policy; both quote the recipient's details from the settings */
export function LegalPage({ title, children }: { title: string; children: (s: DonationSettings) => ReactNode }) {
  const { data, isError, refetch } = useDonationSummaryQuery();

  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 text-[#1a4d3e]">
      <Link to={pathKeys.support} className="text-sm font-bold underline underline-offset-4">
        К призовым фондам
      </Link>
      <h1 className="mt-5 text-2xl sm:text-4xl font-black tracking-tight text-balance">{title}</h1>
      {data ? (
        <>
          <p className="mt-3 text-sm text-[#1a4d3e]/75">Версия {data.settings.termsVersion}</p>
          {data.settings.recipientName && data.settings.recipientInn ? (
            <div className="mt-8 space-y-7 text-base leading-relaxed break-words">{children(data.settings)}</div>
          ) : (
            <p className="mt-8">Документ появится здесь, когда организаторы откроют приём взносов.</p>
          )}
        </>
      ) : isError ? (
        <button type="button" onClick={() => refetch()} className="mt-8 font-bold underline cursor-pointer">
          Не удалось загрузить документ. Загрузить ещё раз
        </button>
      ) : (
        <p role="status" className="mt-8">Загрузка…</p>
      )}
    </article>
  );
}

export function Clause({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}
