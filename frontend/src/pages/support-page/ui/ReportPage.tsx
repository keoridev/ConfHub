import { Link } from "react-router-dom";
import { pathKeys } from "~shared/lib";
import { formatDay, formatSom, useDonationReportQuery } from "~features/donations/api/donationsApi";

export function ReportPage() {
  const { data, isError, refetch } = useDonationReportQuery();
  const funds = data?.sections.filter((s) => s.raised > 0 || s.spent > 0) ?? [];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 text-brand">
      <Link to={pathKeys.support} className="font-bold underline underline-offset-4">
        К призовым фондам
      </Link>
      <h1 className="mt-5 font-display font-semibold text-3xl sm:text-5xl leading-[1.08] tracking-[-0.03em] text-balance">Отчёт о призовых фондах</h1>

      {!data && !isError && <p role="status" className="mt-8">Загрузка…</p>}
      {isError && (
        <button type="button" onClick={() => refetch()} className="mt-8 font-bold underline cursor-pointer">
          Не удалось загрузить отчёт. Загрузить ещё раз
        </button>
      )}
      {data && funds.length === 0 && <p className="mt-8">Подтверждённых взносов и расходов пока нет.</p>}

      {funds.length > 0 && (
        <section className="mt-8 bg-white rounded-2xl p-5 sm:p-8">
          <h2 className="font-display font-semibold text-2xl tracking-tight mb-4">По секциям</h2>
          <ul>
            {funds.map((s) => (
              <li key={s.sectionId} className="border-t border-brand/15 py-4 sm:flex justify-between gap-8">
                <p className="font-semibold min-w-0">{s.sectionTitle}</p>
                <dl className="mt-2 sm:mt-0 grid grid-cols-3 gap-4 sm:gap-6 sm:w-96 shrink-0 tabular-nums">
                  {[
                    ["Собрано", s.raised],
                    ["Потрачено", s.spent],
                    ["Остаток", s.balance],
                  ].map(([label, sum]) => (
                    <div key={label}>
                      <dt className="text-sm text-brand/80">{label}</dt>
                      <dd className="font-bold">{formatSom(Number(sum))}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && data.expenses.length > 0 && (
        <section className="mt-5 bg-white rounded-2xl p-5 sm:p-8">
          <h2 className="font-display font-semibold text-2xl tracking-tight mb-4">На что потрачено</h2>
          <ul>
            {data.expenses.map((e) => (
              <li key={e.id} className="border-t border-brand/15 py-4 flex justify-between gap-6">
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{e.purpose}</p>
                  {e.recipient && <p>Кому: {e.recipient}</p>}
                  <p className="text-brand/80">
                    {formatDay(e.spentOn)}, {e.sectionTitle}
                  </p>
                </div>
                <p className="font-bold whitespace-nowrap tabular-nums">{formatSom(e.amount)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
