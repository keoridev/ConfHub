import {
  donationCode,
  formatSom,
  useTrackedDonationQuery,
  type TrackedDonation,
} from "~features/donations/api/donationsApi";

interface MyDonationsProps {
  tokens: string[];
  openToken: string | null;
  onOpen: (token: string) => void;
  onForget: (token: string) => void;
}

const statusText = (d: TrackedDonation) => {
  if (d.status === "confirmed") return "Получен";
  if (d.status === "rejected") return "Перевод не найден";
  return d.reportedAt ? "Проверяется" : "Ждёт перевода";
};

export function MyDonations({ tokens, openToken, onOpen, onForget }: MyDonationsProps) {
  const others = tokens.filter((t) => t !== openToken);
  if (others.length === 0) return null;

  return (
    <section>
      <h2 className="font-display font-semibold text-xl tracking-tight text-brand mb-2">Ваши взносы</h2>
      <ul>
        {others.map((t) => (
          <Row key={t} token={t} onOpen={() => onOpen(t)} onForget={() => onForget(t)} />
        ))}
      </ul>
    </section>
  );
}

function Row({ token, onOpen, onForget }: { token: string; onOpen: () => void; onForget: () => void }) {
  const { data, error } = useTrackedDonationQuery(token);
  const isGone = (error as { response?: { status?: number } } | null)?.response?.status === 404;

  if (!data && !isGone) return null;
  return (
    <li className="border-t border-brand/15 text-brand">
      {data ? (
        <button type="button" onClick={onOpen} className="w-full py-3 flex justify-between gap-3 text-left cursor-pointer hover:underline underline-offset-4">
          <span className="tabular-nums">
            {donationCode(data.id)}, {formatSom(data.amount)}
          </span>
          <span className="font-bold">{statusText(data)}</span>
        </button>
      ) : (
        <div className="py-3 flex justify-between gap-3">
          <span>Запись удалена оргкомитетом</span>
          <button type="button" onClick={onForget} className="font-bold cursor-pointer hover:underline">
            Убрать
          </button>
        </div>
      )}
    </li>
  );
}
