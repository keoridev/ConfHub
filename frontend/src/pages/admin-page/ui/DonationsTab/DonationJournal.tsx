import {
  donationCode,
  formatSom,
  useAdminDonationEventsQuery,
  type DonationEvent,
} from "~features/donations/api/donationsApi";

const STATUS: Record<string, string> = { pending: "ожидает", confirmed: "подтверждён", rejected: "отклонён" };

function describe(e: DonationEvent): string {
  const d = e.details ?? {};
  const code = e.donationId ? donationCode(e.donationId) : "";
  const sum = formatSom(Number(d.amount) || 0);
  switch (e.action) {
    case "status":
      return `${code}: ${STATUS[String(d.from)] ?? d.from} → ${STATUS[String(d.to)] ?? d.to}`;
    case "delete":
      return `${code}: заявка на ${sum} удалена`;
    case "settings":
      return `Настройки изменены, приём ${d.enabled ? "включён" : "выключен"}, условия ${d.termsVersion}`;
    case "export":
      return `Выгружена таблица взносов, строк: ${d.rows}`;
    case "expense":
      return `Расход ${sum}: ${d.purpose}`;
    case "expense_void":
      return `Расход ${sum} отменён`;
    default:
      return e.action;
  }
}

export function DonationJournal() {
  const { data: events = [] } = useAdminDonationEventsQuery();

  return (
    <details className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs text-sm text-slate-800">
      <summary className="font-black text-slate-900 cursor-pointer">Журнал действий</summary>
      {events.length === 0 ? (
        <p className="mt-3 text-slate-600">Действий пока нет.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-200 max-h-96 overflow-y-auto">
          {events.map((e) => (
            <li key={e.id} className="py-2.5 break-words">
              <p>{describe(e)}</p>
              {e.reason && <p>Причина: {e.reason}</p>}
              <p className="text-xs text-slate-600">
                {new Date(e.createdAt).toLocaleString("ru-RU", { timeZone: "Asia/Bishkek" })}, {e.actorLogin}
              </p>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
