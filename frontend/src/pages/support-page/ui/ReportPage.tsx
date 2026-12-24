import { Link } from "react-router-dom";
import { pathKeys } from "~shared/lib";
import { formatDay, formatSom, useDonationReportQuery } from "~features/donations/api/donationsApi";

export function ReportPage() {
  const { data, isError, refetch } = useDonationReportQuery();
  const funds = data?.sections.filter((s) => s.raised > 0 || s.spent > 0) ?? [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 text-[#1a4d3e]">
      <Link to={pathKeys.support} className="text-sm font-bold underline underline-offset-4">
        К призовым фондам
      </Link>
      <h1 className="mt-5 text-2xl sm:text-4xl font-black tracking-tight text-balance">Отчёт о призовых фондах</h1>

      {!data && !isError && <p role="status" className="mt-8">Загрузка…</p>}
      {isError && (
        <button type="button" onClick={() => refetch()} className="mt-8 font-bold underline cursor-pointer">
          Не удалось загрузить отчёт. Загрузить ещё раз
        </button>
      )}
      {data && funds.length === 0 && <p className="mt-8">Подтверждённых взносов и расходов пока нет.</p>}

      {funds.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold mb-2">По секциям</h2>
          <ul>
            {funds.map((s) => (
              <li key={s.sectionId} className="border-t border-[#1a4d3e]/15 py-4 sm:flex justify-between gap-8">
                <p className="font-semibold min-w-0">{s.sectionTitle}</p>
                <dl className="mt-2 sm:mt-0 grid grid-cols-3 gap-4 sm:gap-6 shrink-0 tabular-nums">
                  {[
                    ["Собрано", s.raised],
                    ["Потрачено", s.spent],
                    ["Остаток", s.balance],
                  ].map(([label, sum]) => (
                    <div key={label}>
                      <dt className="text-xs text-[#1a4d3e]/75">{label}</dt>
                      <dd className="font-bold text-sm">{formatSom(Number(sum))}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && data.expenses.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold mb-2">На что потрачено</h2>
          <ul>
            {data.expenses.map((e) => (
              <li key={e.id} className="border-t border-[#1a4d3e]/15 py-4 flex justify-between gap-6 text-sm">
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{e.purpose}</p>
                  {e.recipient && <p>Кому: {e.recipient}</p>}
                  <p className="text-[#1a4d3e]/75">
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
