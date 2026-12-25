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
      return `${code}: ${STATUS[String(d.from)] ?? d.from}, стал ${STATUS[String(d.to)] ?? d.to}`;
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
    <section className="p-5 sm:p-7 bg-white rounded-2xl">
      <h2 className="font-display font-semibold text-2xl tracking-tight">Журнал действий</h2>
      <p className="mt-1.5 text-brand/85">Кто и когда менял взносы, расходы и настройки. Записи нельзя удалить.</p>
      {events.length === 0 ? (
        <p className="mt-3 text-brand/80">Действий пока нет.</p>
      ) : (
        <ul className="mt-3 divide-y divide-brand/12">
          {events.map((e) => (
            <li key={e.id} className="py-2.5 break-words">
              <p>{describe(e)}</p>
              {e.reason && <p>Причина: {e.reason}</p>}
              <p className="text-sm text-brand/80">
                {new Date(e.createdAt).toLocaleString("ru-RU", { timeZone: "Asia/Bishkek" })}, {e.actorLogin}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
