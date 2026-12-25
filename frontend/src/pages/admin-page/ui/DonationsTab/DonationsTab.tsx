import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { CheckCircle2, Clock, Download, Trash2, XCircle } from "lucide-react";
import { apiClient } from "~shared/lib/api/client";
import { pathKeys, plural } from "~shared/lib";
import { TabHeader } from "../parts";
import { DonationJournal } from "./DonationJournal";
import { ExpensesPanel } from "./ExpensesPanel";
import {
  useAdminDonationsQuery,
  useDonationSummaryQuery,
  useAdminUpdateDonationStatusMutation,
  useAdminDeleteDonationMutation,
  useAdminUpdateDonationSettingsMutation,
  useAdminUpdateSectionGoalMutation,
  useAdminUploadDonationQrMutation,
  useAdminDonationSettingsQuery,
  useAdminExportDonationsMutation,
  apiErrorMessage,
  resolveDonationLogoUrl,
  PAYMENT_METHOD_LABELS,
  formatSom,
  type DonationSettings,
  type DonationStatus,
} from "~features/donations/api/donationsApi";

function AdminLogoThumb({ url, alt }: { url: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    const apiPath = url.startsWith("/api/") ? url.slice(4) : url;
    apiClient
      .get<Blob>(apiPath, { responseType: "blob" })
      .then((res) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(res.data);
        setSrc(objectUrl);
      })
      .catch(() => {});

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  if (!src) return null;
  return (
    <img
      src={src}
      alt={alt}
      className="size-9 rounded-lg object-contain bg-white border border-brand/12 p-0.5 shrink-0"
    />
  );
}

function DonationState({ status, reported }: { status: DonationStatus; reported: boolean }) {
  const [Icon, text, color] =
    status === "confirmed"
      ? [CheckCircle2, "Подтверждён", "text-emerald-800"]
      : status === "rejected"
      ? [XCircle, "Отклонён", "text-red-700"]
      : reported
      ? [Clock, "Сообщил о переводе, проверьте счёт", "text-amber-800"]
      : [Clock, "Ещё не сообщил о переводе", "text-brand/80"];
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-bold ${color}`}>
      <Icon className="size-3.5 shrink-0" />
      {text}
    </span>
  );
}

const LEGAL_FIELDS: {
  key: "recipientInn" | "contact" | "recipientAddress" | "leftoverRule" | "dataRetention" | "dataLocation";
  label: string;
  placeholder: string;
  max: number;
  wide?: boolean;
}[] = [
  { key: "recipientInn", label: "ИНН (14 цифр)", placeholder: "00000000000000", max: 14 },
  { key: "contact", label: "Контакт для вопросов и возвратов", placeholder: "Почта или телефон", max: 200 },
  { key: "recipientAddress", label: "Адрес", placeholder: "г. Бишкек, ...", max: 300, wide: true },
  {
    key: "leftoverRule",
    label: "Что будет с остатком средств",
    placeholder: "Если секция отменена или деньги остались, они идут на ...",
    max: 1000,
    wide: true,
  },
  { key: "dataRetention", label: "Сколько хранятся данные доноров", placeholder: "Например, 5 лет", max: 200 },
  { key: "dataLocation", label: "Где хранятся данные", placeholder: "Страна и хостинг", max: 200 },
];

const VIEWS = [
  { id: "donations", label: "Взносы" },
  { id: "expenses", label: "Расходы" },
  { id: "goals", label: "Цели" },
  { id: "requisites", label: "Реквизиты и условия" },
  { id: "journal", label: "Журнал действий" },
];

export function DonationsTab() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sectionFilter, setSectionFilter] = useState<number>(0);

  const { data: donations = [], isLoading } = useAdminDonationsQuery(statusFilter, sectionFilter);
  const { data: summary } = useDonationSummaryQuery();

  const updateStatus = useAdminUpdateDonationStatusMutation();
  const deleteDonation = useAdminDeleteDonationMutation();
  const updateSettings = useAdminUpdateDonationSettingsMutation();
  const updateGoal = useAdminUpdateSectionGoalMutation();
  const uploadQr = useAdminUploadDonationQrMutation();
  const exportCsv = useAdminExportDonationsMutation();
  const { data: saved } = useAdminDonationSettingsQuery();
  const formFilled = useRef(false);
  const goalsFilled = useRef(false);

  const [settingsForm, setSettingsForm] = useState<DonationSettings>({
    enabled: false,
    recipientName: "",
    mbankPhone: "",
    odengiPhone: "",
    elqrPayload: "",
    qrImageUrl: "",
    bankDetails: "",
    instructions: "",
    recipientInn: "",
    recipientAddress: "",
    contact: "",
    leftoverRule: "",
    dataRetention: "",
    dataLocation: "",
    entityAccounts: false,
    legalReviewed: false,
    termsVersion: "",
  });
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [goalDrafts, setGoalDrafts] = useState<Record<number, string>>({});
  const [savedGoalId, setSavedGoalId] = useState<number | null>(null);

  useEffect(() => {
    if (!saved || formFilled.current) return;
    formFilled.current = true;
    setSettingsForm(saved.settings);
  }, [saved]);

  // Fill the goals once: the summary reloads after every confirmed donation,
  // and that must not wipe what the admin is still typing.
  useEffect(() => {
    if (!summary || goalsFilled.current) return;
    goalsFilled.current = true;
    setGoalDrafts(
      Object.fromEntries(summary.sections.map((s) => [s.sectionId, String(s.goalAmount || 0)]))
    );
  }, [summary]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSettingsForm(await updateSettings.mutateAsync(settingsForm));
    } catch (err) {
      toast.error(apiErrorMessage(err, "Не удалось сохранить реквизиты"));
      return;
    }
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2000);
  };

  const handleSaveGoal = async (sectionId: number) => {
    const val = Math.max(0, parseInt(goalDrafts[sectionId] || "0", 10) || 0);
    try {
      await updateGoal.mutateAsync({ sectionId, goalAmount: val });
    } catch (err) {
      toast.error(apiErrorMessage(err, "Не удалось сохранить цель"));
      return;
    }
    setSavedGoalId(sectionId);
    setTimeout(() => setSavedGoalId(null), 1500);
  };

  const handleQrUpload = async (file?: File) => {
    if (!file) return;
    try {
      const url = await uploadQr.mutateAsync(file);
      setSettingsForm((prev) => ({ ...prev, qrImageUrl: url }));
      toast.info("QR-код загружен. Нажмите «Сохранить», чтобы показать его на сайте.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Не удалось загрузить QR-код"));
    }
  };

  const setStatus = (id: number, status: DonationStatus, from: DonationStatus) => {
    let reason: string | undefined;
    if (from === "confirmed") {
      reason = window.prompt(`Почему отменяете подтверждённый взнос DON-${id}?`)?.trim();
      if (!reason) return;
    }
    updateStatus.mutate(
      { id, status, reason },
      { onError: (err) => toast.error(apiErrorMessage(err, "Не удалось изменить статус")) }
    );
  };

  const handleExport = () =>
    exportCsv.mutate(undefined, {
      onSuccess: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `donations-${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bishkek" })}.csv`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      },
      onError: () => toast.error("Не удалось выгрузить взносы"),
    });

  // Counted from the summary so that list filters do not change it
  const pendingCount = (summary?.sections ?? []).reduce((n, s) => n + s.pendingCount, 0);
  const missing = saved?.missing ?? [];

  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((v) => v.id === params.get("view"))?.id ?? "donations";
  const setView = (id: string) => setParams({ tab: "donations", view: id }, { preventScrollReset: true });

  return (
    <>
      <TabHeader
        title="Призовой фонд"
        text="Взносы спонсоров на призы: проверка поступлений, расходы и реквизиты. Подтверждённые суммы и расходы видны в публичном отчёте."
      />

      {missing.length > 0 && (
        <div className="rounded-2xl bg-amber-50 text-amber-950 p-5 flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
          <div className="max-w-3xl flex-1 basis-80">
            <p className="font-bold text-lg">Приём взносов закрыт</p>
            <p className="mt-1">Чтобы его включить, заполните:</p>
            <ul className="mt-1 list-disc pl-5 sm:columns-2 gap-x-8">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
          {view !== "requisites" && (
            <button type="button" onClick={() => setView("requisites")} className="btn-line">
              Заполнить реквизиты
            </button>
          )}
        </div>
      )}

      <dl className="grid sm:grid-cols-3 gap-x-8 gap-y-4">
        {[
          ["Собрано", formatSom(summary?.totalRaised ?? 0), plural(summary?.totalConfirmed ?? 0, "взнос подтверждён", "взноса подтверждены", "взносов подтверждено")],
          ["Ждут проверки", String(pendingCount), "Сверьте со счётом и нажмите «Деньги пришли»"],
          ["Приём взносов", summary?.settings.enabled ? "Открыт" : "Закрыт", "Включается в реквизитах"],
        ].map(([name, value, note]) => (
          <div key={name} className="border-t-2 border-brand pt-3">
            <dt className="text-brand/80">{name}</dt>
            <dd className="font-display font-semibold text-3xl tracking-tight">{value}</dd>
            <dd className="mt-1 text-sm text-brand/80">{note}</dd>
          </div>
        ))}
      </dl>

      <div role="group" aria-label="Что показать" className="flex gap-2 overflow-x-auto py-1 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none]">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={v.id === view}
            onClick={() => setView(v.id)}
            className={`shrink-0 h-11 px-4 rounded-full font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              v.id === view ? "bg-brand text-white" : "bg-white hover:bg-brand/10"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {view === "donations" && (
      <div className="bg-white rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 grid sm:grid-cols-[1fr_1fr_auto] gap-3 border-b border-brand/12">
          <select aria-label="Состояние" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="field cursor-pointer">
            <option value="">Все взносы</option>
            <option value="pending">Ждут проверки</option>
            <option value="confirmed">Подтверждённые</option>
            <option value="rejected">Отклонённые</option>
          </select>
          <select aria-label="Секция" value={sectionFilter} onChange={(e) => setSectionFilter(Number(e.target.value))} className="field cursor-pointer">
            <option value={0}>Все секции</option>
            {(summary?.sections ?? []).map((s) => (
              <option key={s.sectionId} value={s.sectionId}>
                {s.sectionTitle}
              </option>
            ))}
          </select>
          <button type="button" onClick={handleExport} disabled={exportCsv.isPending} className="btn-line">
            <Download aria-hidden className="size-5" />
            {exportCsv.isPending ? "Готовим файл…" : "Скачать таблицу"}
          </button>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-brand/80">Загрузка...</div>
        ) : donations.length === 0 ? (
          <div className="p-8 text-center text-sm text-brand/80">
            {statusFilter || sectionFilter ? "По этому фильтру взносов нет." : "Взносов пока нет."}
          </div>
        ) : (
          <ul className="divide-y divide-brand/12">
            {donations.map((d) => {
              const about = [d.donorRole, d.donorOrg, d.donorContact].filter(Boolean).join(", ");
              return (
                <li key={d.id} className="p-4 grid gap-3 lg:grid-cols-[9rem_minmax(0,1fr)_auto] lg:gap-6 text-sm text-brand">
                  <div className="flex lg:block items-baseline justify-between gap-3">
                    <div className="text-lg font-bold text-brand whitespace-nowrap">{formatSom(d.amount)}</div>
                    <div className="text-sm text-brand/80">
                      <strong className="text-brand">DON-{d.id}</strong>,{" "}
                      {new Date(d.createdAt).toLocaleString("ru-RU", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Asia/Bishkek",
                      })}
                    </div>
                  </div>

                  <div className="flex items-start gap-3 min-w-0">
                    {d.donorLogoUrl && <AdminLogoThumb url={d.donorLogoUrl} alt={d.donorOrg || d.donorName} />}
                    <div className="min-w-0 space-y-0.5 break-words">
                      <p className="font-bold text-brand">
                        {d.donorName}
                        {d.isAnonymous && <span className="font-normal text-brand/80"> (имя скрыто на сайте)</span>}
                      </p>
                      {about && <p className="text-sm text-brand/80">{about}</p>}
                      <p className="text-sm text-brand/80">{d.sectionTitle}</p>
                      <p className="text-sm">
                        {PAYMENT_METHOD_LABELS[d.paymentMethod] || d.paymentMethod}
                        {d.paymentReference && <strong>, чек {d.paymentReference}</strong>}
                      </p>
                      {d.message && <p className="text-sm">«{d.message}»</p>}
                    </div>
                  </div>

                  <div className="flex flex-col lg:items-end gap-2.5">
                    <DonationState status={d.status} reported={Boolean(d.reportedAt)} />
                    <div className="flex flex-wrap items-center gap-2">
                      {d.status !== "confirmed" && (
                        <button
                          type="button"
                          disabled={updateStatus.isPending}
                          onClick={() => setStatus(d.id, "confirmed", d.status)}
                          className="btn-gold min-h-11!"
                        >
                          Деньги пришли
                        </button>
                      )}
                      {d.status !== "rejected" && (
                        <button
                          type="button"
                          disabled={updateStatus.isPending}
                          onClick={() => setStatus(d.id, "rejected", d.status)}
                          className="btn-line min-h-11!"
                        >
                          {d.status === "confirmed" ? "Отменить" : "Не пришли"}
                        </button>
                      )}
                      {!d.firstConfirmedAt && <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Удалить запись DON-${d.id}?`)) {
                            deleteDonation.mutate(d.id, {
                              onError: (err) => toast.error(apiErrorMessage(err, "Не удалось удалить запись")),
                            });
                          }
                        }}
                        className="size-11 rounded-full flex items-center justify-center text-red-800 hover:bg-red-50 cursor-pointer"
                        aria-label={`Удалить запись DON-${d.id}`}
                        title="Удалить"
                      >
                        <Trash2 className="size-4" />
                      </button>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      )}

      {view === "requisites" && (
        <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl p-5 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="max-w-2xl">
              <h2 className="font-display font-semibold text-2xl tracking-tight">Получатель, реквизиты и условия</h2>
              <p className="mt-1.5 text-brand/85">Эти данные увидят спонсоры на странице взноса, в оферте и в политике данных.</p>
            </div>
            <label className="min-h-11 flex items-center gap-3 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.enabled}
                onChange={(e) => setSettingsForm({ ...settingsForm, enabled: e.target.checked })}
                className="size-5 accent-brand"
              />
              Принимать взносы
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2">
              <label htmlFor="d-recipient" className="block font-bold mb-1.5">
                Получатель: полное название юрлица
              </label>
              <input
                id="d-recipient"
                type="text"
                value={settingsForm.recipientName}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, recipientName: e.target.value })
                }
                placeholder="Учреждение «...»"
                className="field"
              />
            </div>

            {LEGAL_FIELDS.map((f) => (
              <div key={f.key} className={f.wide ? "sm:col-span-2" : ""}>
                <label htmlFor={`d-${f.key}`} className="block font-bold mb-1.5">
                  {f.label}
                </label>
                <textarea
                  id={`d-${f.key}`}
                  rows={f.wide ? 2 : 1}
                  maxLength={f.max}
                  value={settingsForm[f.key]}
                  onChange={(e) => setSettingsForm({ ...settingsForm, [f.key]: e.target.value })}
                  placeholder={f.placeholder}
                  className="field resize-none"
                />
              </div>
            ))}

            <div>
              <label htmlFor="d-mbank" className="block font-bold mb-1.5">MBank юрлица</label>
              <input id="d-mbank"
                type="text"
                value={settingsForm.mbankPhone}
                onChange={(e) => setSettingsForm({ ...settingsForm, mbankPhone: e.target.value })}
                placeholder="+996 555 00 00 00"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="d-odengi" className="block font-bold mb-1.5">О!Деньги юрлица</label>
              <input id="d-odengi"
                type="text"
                value={settingsForm.odengiPhone}
                onChange={(e) => setSettingsForm({ ...settingsForm, odengiPhone: e.target.value })}
                placeholder="+996 700 00 00 00"
                className="field"
              />
            </div>

            <div className="sm:col-span-2 p-4 rounded-xl bg-brand/5 flex flex-col sm:flex-row gap-4">
              <div className="size-28 shrink-0 self-center rounded-lg bg-white border border-brand/12 flex items-center justify-center overflow-hidden">
                {settingsForm.qrImageUrl ? (
                  <img
                    src={resolveDonationLogoUrl(settingsForm.qrImageUrl)}
                    alt="QR-код для донатов"
                    className="size-full object-contain"
                  />
                ) : settingsForm.elqrPayload ? (
                  <QRCodeSVG value={settingsForm.elqrPayload} size={104} marginSize={1} />
                ) : (
                  <span className="text-brand/80 text-center px-2">QR-кода нет</span>
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-2.5">
                <p className="text-brand leading-relaxed">
                  Загрузите картинку QR-кода из приложения банка или вставьте платёжную ссылку: код по
                  ней сайт нарисует сам.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="btn-line min-h-11!">
                    {uploadQr.isPending ? "Загружаем..." : "Загрузить картинку"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={uploadQr.isPending}
                      onChange={(e) => {
                        handleQrUpload(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {settingsForm.qrImageUrl && (
                    <button
                      type="button"
                      onClick={() => setSettingsForm({ ...settingsForm, qrImageUrl: "" })}
                      className="font-bold text-red-700 hover:underline cursor-pointer"
                    >
                      Убрать картинку
                    </button>
                  )}
                </div>
                <div>
                  <label htmlFor="elqr-link" className="block font-bold mb-1.5">
                    Платёжная ссылка ЭлQR
                  </label>
                  <input
                    id="elqr-link"
                    type="url"
                    value={settingsForm.elqrPayload}
                    onChange={(e) => setSettingsForm({ ...settingsForm, elqrPayload: e.target.value })}
                    placeholder="https://app.mbank.kg/qr/..."
                    className="field"
                  />
                </div>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="d-bank" className="block font-bold mb-1.5">
                Банковские реквизиты (р/с, БИК, ИНН)
              </label>
              <textarea id="d-bank"
                rows={2}
                value={settingsForm.bankDetails}
                onChange={(e) => setSettingsForm({ ...settingsForm, bankDetails: e.target.value })}
                placeholder="ОАО «...», р/с ..., БИК ..."
                className="field resize-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="d-instr" className="block font-bold mb-1.5">Инструкция спонсорам</label>
              <textarea id="d-instr"
                rows={2}
                value={settingsForm.instructions}
                onChange={(e) => setSettingsForm({ ...settingsForm, instructions: e.target.value })}
                className="field resize-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.entityAccounts}
                onChange={(e) => setSettingsForm({ ...settingsForm, entityAccounts: e.target.checked })}
                className="size-5 mt-0.5 accent-brand shrink-0"
              />
              Все счета, кошельки и QR-код оформлены на это юрлицо, а не на человека
            </label>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.legalReviewed}
                onChange={(e) => setSettingsForm({ ...settingsForm, legalReviewed: e.target.checked })}
                className="size-5 mt-0.5 accent-brand shrink-0"
              />
              <span>
                Юрист проверил{" "}
                <a href={pathKeys.supportOffer} target="_blank" rel="noreferrer" className="font-bold underline">
                  оферту
                </a>{" "}
                и{" "}
                <a href={pathKeys.supportPrivacy} target="_blank" rel="noreferrer" className="font-bold underline">
                  политику данных
                </a>
              </span>
            </label>
          </div>

          <button type="submit" disabled={updateSettings.isPending} className="btn-gold">
            {settingsSaved ? "Сохранено" : updateSettings.isPending ? "Сохраняем…" : "Сохранить реквизиты"}
          </button>
        </form>
      )}

      {view === "goals" && (
        <div className="bg-white rounded-2xl p-5 sm:p-7">
          <h2 className="font-display font-semibold text-2xl tracking-tight">Цели по секциям</h2>
          <p className="mt-1.5 mb-4 text-brand/85">
            Сколько нужно собрать на призы. На странице взноса появится полоса с прогрессом. Ноль убирает цель.
          </p>
          <ul className="divide-y divide-brand/12">
            {(summary?.sections ?? []).map((s) => (
              <li key={s.sectionId} className="py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <div className="min-w-0 flex-1 basis-72">
                  <p className="font-semibold leading-snug">{s.sectionTitle}</p>
                  <p className="text-sm text-brand/80">Собрано {formatSom(s.raisedAmount)}</p>
                </div>
                <form
                  className="flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSaveGoal(s.sectionId);
                  }}
                >
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={goalDrafts[s.sectionId] ?? "0"}
                    onChange={(e) => setGoalDrafts({ ...goalDrafts, [s.sectionId]: e.target.value })}
                    aria-label={`Цель, сом: ${s.sectionTitle}`}
                    className="field w-32! text-right tabular-nums"
                  />
                  <button type="submit" className="btn-line w-32">
                    {savedGoalId === s.sectionId ? "Сохранено" : "Сохранить"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      )}

      {view === "expenses" && <ExpensesPanel />}
      {view === "journal" && <DonationJournal />}
    </>
  );
}
