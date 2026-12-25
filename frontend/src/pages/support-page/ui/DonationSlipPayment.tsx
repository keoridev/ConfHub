import { useState, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy } from "lucide-react";
import { copyText } from "~shared/lib";
import {
  apiErrorMessage,
  availablePaymentMethods,
  donationCode,
  formatSom,
  resolveDonationLogoUrl,
  PAYMENT_METHOD_LABELS,
  useReportDonationPaidMutation,
  useTrackedDonationQuery,
  type DonationSettings,
  type PaymentMethod,
  type TrackedDonation,
} from "~features/donations/api/donationsApi";
import { Slip, fieldClass, labelClass, primaryButtonClass } from "./Slip";

interface DonationSlipPaymentProps {
  token: string;
  settings: DonationSettings;
  onNew: () => void;
}

export function DonationSlipPayment({ token, settings, onNew }: DonationSlipPaymentProps) {
  const { data: donation, isError, refetch } = useTrackedDonationQuery(token);

  if (!donation) {
    return (
      <div className="bg-white rounded-2xl border border-[#1a4d3e]/20 p-6 text-sm text-[#1a4d3e] space-y-4" role="status">
        <p>{isError ? "Не удалось открыть взнос. Возможно, оргкомитет удалил запись." : "Открываем взнос…"}</p>
        {isError && (
          <div className="flex gap-5 font-bold">
            <button type="button" onClick={() => refetch()} className="underline underline-offset-4 cursor-pointer">
              Открыть ещё раз
            </button>
            <button type="button" onClick={onNew} className="underline underline-offset-4 cursor-pointer">
              Новый взнос
            </button>
          </div>
        )}
      </div>
    );
  }

  const isWaiting = donation.status === "pending";
  const top = (
    <div className="relative">
      <dl className="space-y-3">
        <div>
          <dt className="text-xs text-[#1a4d3e]/75">Секция</dt>
          <dd className="text-sm font-semibold leading-snug">{donation.sectionTitle}</dd>
        </div>
        <CopyRow
          label="Сумма"
          value={formatSom(donation.amount)}
          copy={isWaiting ? String(donation.amount) : null}
        />
        <CopyRow
          label={isWaiting ? "Код для комментария к переводу" : "Код взноса"}
          value={donationCode(donation.id)}
          copy={isWaiting ? undefined : null}
        />
      </dl>
      {donation.status === "confirmed" && <Stamp />}
    </div>
  );

  return (
    <Slip top={top}>
      {donation.status === "pending" && !donation.reportedAt ? (
        <PayStep token={token} donation={donation} settings={settings} />
      ) : (
        <Outcome donation={donation} settings={settings} />
      )}
      <button
        type="button"
        onClick={onNew}
        className="mt-5 text-sm font-bold underline underline-offset-4 cursor-pointer"
      >
        Сделать другой взнос
      </button>
    </Slip>
  );
}

function PayStep({ token, donation, settings }: { token: string; donation: TrackedDonation; settings: DonationSettings }) {
  const report = useReportDonationPaidMutation();
  const methods = availablePaymentMethods(settings);
  const [method, setMethod] = useState<PaymentMethod>(
    methods.includes(donation.paymentMethod) ? donation.paymentMethod : methods[0]
  );
  const [reference, setReference] = useState("");

  if (methods.length === 0) {
    return (
      <p className="text-sm leading-relaxed">
        Заявка у оргкомитета. Вам напишут по указанному контакту и подскажут, как передать взнос.
      </p>
    );
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!report.isPending) {
          report.mutate({ token, paymentMethod: method, paymentReference: reference.trim() });
        }
      }}
    >
      <p className="text-sm leading-relaxed">
        Переведите сумму и вставьте код в комментарий: по нему оргкомитет узнает ваш перевод.
      </p>

      {methods.length > 1 && (
        <div role="group" aria-label="Способ перевода" className="flex flex-wrap gap-2">
          {methods.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={m === method}
              onClick={() => setMethod(m)}
              className={`px-3.5 py-2.5 rounded-lg text-sm font-bold cursor-pointer transition-colors ${
                m === method ? "bg-[#1a4d3e] text-white" : "bg-[#1a4d3e]/7 hover:bg-[#1a4d3e]/14"
              }`}
            >
              {PAYMENT_METHOD_LABELS[m]}
            </button>
          ))}
        </div>
      )}

      <Requisites method={method} settings={settings} />

      {settings.instructions && (
        <p className="text-xs text-[#1a4d3e]/75 leading-relaxed whitespace-pre-line">{settings.instructions}</p>
      )}

      <div>
        <label htmlFor="d-ref" className={labelClass}>
          Номер чека (по желанию)
        </label>
        <input
          id="d-ref"
          value={reference}
          maxLength={120}
          autoComplete="off"
          onChange={(e) => setReference(e.target.value)}
          className={fieldClass}
        />
        <p className="text-xs text-[#1a4d3e]/75 mt-1.5">Поможет, если вы забыли указать код в комментарии.</p>
      </div>

      {report.isError && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {apiErrorMessage(report.error, "Не удалось отметить перевод. Проверьте связь и попробуйте ещё раз.")}
        </p>
      )}
      <button type="submit" disabled={report.isPending} className={primaryButtonClass}>
        {report.isPending ? "Сохраняем…" : "Я перевёл деньги"}
      </button>
    </form>
  );
}

function Requisites({ method, settings }: { method: PaymentMethod; settings: DonationSettings }) {
  const recipient = settings.recipientName && (
    <p className="text-sm">
      <span className="block text-xs text-[#1a4d3e]/75">Получатель</span>
      <span className="font-semibold">{settings.recipientName}</span>
    </p>
  );

  if (method === "elqr") {
    return (
      <div className="space-y-4">
        <div className="flex justify-center">
          {settings.qrImageUrl ? (
            <img
              src={resolveDonationLogoUrl(settings.qrImageUrl)}
              alt="QR-код для перевода"
              className="w-full max-w-60 rounded-lg"
            />
          ) : (
            <QRCodeSVG value={settings.elqrPayload} size={208} marginSize={2} title="QR-код для перевода" />
          )}
        </div>
        <p className="text-sm text-center text-pretty">
          Отсканируйте код в приложении любого банка Кыргызстана.
        </p>
        {settings.elqrPayload && (
          <a
            href={settings.elqrPayload}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-center px-4 py-3 rounded-xl border-2 border-[#1a4d3e] font-bold text-sm hover:bg-[#1a4d3e]/6"
          >
            Открыть оплату на этом устройстве
          </a>
        )}
        {recipient}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {recipient}
      {method === "mbank" && <CopyRow as="div" label="Номер MBank" value={settings.mbankPhone} />}
      {method === "odengi" && <CopyRow as="div" label="Номер О!Деньги" value={settings.odengiPhone} />}
      {method === "card" && <CopyRow as="div" multiline label="Банковские реквизиты" value={settings.bankDetails} />}
    </div>
  );
}

function Outcome({ donation, settings }: { donation: TrackedDonation; settings: DonationSettings }) {
  if (donation.status === "confirmed") {
    return (
      <p className="text-sm leading-relaxed">
        <strong className="block text-lg mb-1">Спасибо, взнос получен</strong>
        {formatSom(donation.amount)} уже в призовом фонде секции.
      </p>
    );
  }
  if (donation.status === "rejected") {
    return (
      <p className="text-sm leading-relaxed">
        <strong className="block text-lg mb-1">Перевод не найден</strong>
        Оргкомитет не увидел поступления. Если вы переводили деньги, напишите оргкомитету и назовите
        код {donationCode(donation.id)}.
      </p>
    );
  }
  return (
    <p className="text-sm leading-relaxed" role="status">
      <strong className="block text-lg mb-1">Ждём подтверждения</strong>
      {settings.recipientName || "Оргкомитет"} сверит поступление, и взнос появится в фонде. Страницу
      можно закрыть: в этом браузере взнос останется в списке «Ваши взносы».
    </p>
  );
}

function Stamp() {
  return (
    <div
      aria-hidden
      className="absolute right-1 bottom-4 -rotate-12 px-3 py-1 rounded-md border-3 border-[#b0852a] text-[#8a6516] text-xl font-black motion-safe:animate-in motion-safe:zoom-in-150 motion-safe:fade-in motion-safe:duration-300"
    >
      Получено
    </div>
  );
}

function CopyRow({
  label,
  value,
  copy = value,
  multiline,
  as = "dl",
}: {
  label: string;
  value: string;
  /** What the button copies; null hides the button */
  copy?: string | null;
  multiline?: boolean;
  as?: "dl" | "div";
}) {
  const [copied, setCopied] = useState(false);
  const Term = as === "dl" ? "dt" : "p";
  const Value = as === "dl" ? "dd" : "p";
  const icon: ReactNode = copied ? <Check className="size-4" /> : <Copy className="size-4" />;

  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <Term className="text-xs text-[#1a4d3e]/75">{label}</Term>
        <Value
          className={
            multiline
              ? "text-sm font-semibold whitespace-pre-line break-words"
              : "text-xl font-black tabular-nums break-words"
          }
        >
          {value}
        </Value>
      </div>
      {copy !== null && (
        <button
          type="button"
          aria-label={copied ? "Скопировано" : `Скопировать: ${label}`}
          onClick={async () => {
            if (await copyText(copy)) {
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }
          }}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#1a4d3e]/7 hover:bg-[#1a4d3e]/14 text-xs font-bold cursor-pointer"
        >
          {icon}
          {copied ? "Скопировано" : "Копировать"}
        </button>
      )}
    </div>
  );
}
