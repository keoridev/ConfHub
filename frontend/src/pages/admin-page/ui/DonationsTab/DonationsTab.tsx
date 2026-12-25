import { useState, useEffect, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import {
  Heart,
  Trash2,
  Settings,
  Target,
  Save,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { apiClient } from "~shared/lib/api/client";
import { pathKeys } from "~shared/lib";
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
      className="size-9 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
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
      : [Clock, "Ещё не сообщил о переводе", "text-slate-600"];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${color}`}>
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

  return (
    <div className="space-y-6">
      {missing.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center gap-3">
          <AlertTriangle className="size-5 text-amber-700 shrink-0" />
          <p className="text-sm flex-1">
            <strong>Приём взносов закрыт.</strong> Чтобы его включить, нужны: {missing.join("; ")}.
          </p>
          <a
            href="#donation-requisites"
            className="shrink-0 px-4 py-2.5 rounded-xl bg-amber-900 text-white text-sm font-bold text-center"
          >
            Заполнить
          </a>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Подтверждено в фонде
          </span>
          <p className="text-2xl font-black text-[#1a4d3e] mt-1">
            {formatSom(summary?.totalRaised ?? 0)}
          </p>
          <span className="text-xs text-slate-500">
            Подтверждённых донатов: {summary?.totalConfirmed ?? 0}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
            Ожидают проверки
          </span>
          <p className="text-2xl font-black text-amber-700 mt-1">{pendingCount}</p>
          <span className="text-xs text-slate-500">
            Сверьте поступление в MBank / ЭлQR и нажмите «Деньги пришли»
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Взносы на сайте
          </span>
          <p className="text-lg font-black text-slate-800 mt-1">
            {summary?.settings.enabled ? "Приём открыт" : "Приём закрыт"}
          </p>
          <span className="text-xs text-slate-500">
            Настраивается в блоке реквизитов ниже
          </span>
        </div>
      </div>

      {/* Donations List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Heart className="size-4 text-[#1a4d3e]" />
            <h3 className="text-sm font-black text-slate-900">Поступившие заявки на донат</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleExport}
              disabled={exportCsv.isPending}
              className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-60 font-bold cursor-pointer"
            >
              {exportCsv.isPending ? "Готовим файл…" : "Скачать все взносы (CSV)"}
            </button>
            <select
              aria-label="Статус"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700"
            >
              <option value="">Все статусы</option>
              <option value="pending">Ожидают проверки</option>
              <option value="confirmed">Подтверждённые</option>
              <option value="rejected">Отклонённые</option>
            </select>

            <select
              aria-label="Секция"
              value={sectionFilter}
              onChange={(e) => setSectionFilter(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 max-w-[220px]"
            >
              <option value={0}>Все секции</option>
              {(summary?.sections ?? []).map((s) => (
                <option key={s.sectionId} value={s.sectionId}>
                  №{s.sectionId}: {s.sectionTitle}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-600">Загрузка...</div>
        ) : donations.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            {statusFilter || sectionFilter ? "По этому фильтру взносов нет." : "Взносов пока нет."}
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {donations.map((d) => {
              const about = [d.donorRole, d.donorOrg, d.donorContact].filter(Boolean).join(", ");
              return (
                <li key={d.id} className="p-4 grid gap-3 lg:grid-cols-[9rem_minmax(0,1fr)_auto] lg:gap-6 text-sm text-slate-800">
                  <div className="flex lg:block items-baseline justify-between gap-3">
                    <div className="text-lg font-black text-[#1a4d3e] whitespace-nowrap">{formatSom(d.amount)}</div>
                    <div className="text-xs text-slate-600">
                      <strong className="text-slate-900">DON-{d.id}</strong>,{" "}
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
                      <p className="font-bold text-slate-900">
                        {d.donorName}
                        {d.isAnonymous && <span className="font-normal text-slate-600"> (имя скрыто на сайте)</span>}
                      </p>
                      {about && <p className="text-xs text-slate-600">{about}</p>}
                      <p className="text-xs text-slate-600">{d.sectionTitle}</p>
                      <p className="text-xs">
                        {PAYMENT_METHOD_LABELS[d.paymentMethod] || d.paymentMethod}
                        {d.paymentReference && <strong>, чек {d.paymentReference}</strong>}
                      </p>
                      {d.message && <p className="text-xs">«{d.message}»</p>}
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
                          className="px-3.5 py-2 rounded-lg bg-[#1a4d3e] hover:bg-[#143d31] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                        >
                          Деньги пришли
                        </button>
                      )}
                      {d.status !== "rejected" && (
                        <button
                          type="button"
                          disabled={updateStatus.isPending}
                          onClick={() => setStatus(d.id, "rejected", d.status)}
                          className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-60 text-xs font-bold cursor-pointer"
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
                        className="p-2 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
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

      {/* Two columns: Payment Requisites + Per-Section Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Settings */}
        <form
          id="donation-requisites"
          onSubmit={handleSaveSettings}
          className="scroll-mt-28 p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Settings className="size-4 text-[#1a4d3e]" />
              <h3 className="text-sm font-black text-slate-900">Получатель, реквизиты и условия</h3>
            </div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.enabled}
                onChange={(e) => setSettingsForm({ ...settingsForm, enabled: e.target.checked })}
                className="size-4 accent-[#1a4d3e]"
              />
              <span>Принимать взносы</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label htmlFor="d-recipient" className="block font-bold text-slate-700 mb-1">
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
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            {LEGAL_FIELDS.map((f) => (
              <div key={f.key} className={f.wide ? "sm:col-span-2" : ""}>
                <label htmlFor={`d-${f.key}`} className="block font-bold text-slate-700 mb-1">
                  {f.label}
                </label>
                <textarea
                  id={`d-${f.key}`}
                  rows={f.wide ? 2 : 1}
                  maxLength={f.max}
                  value={settingsForm[f.key]}
                  onChange={(e) => setSettingsForm({ ...settingsForm, [f.key]: e.target.value })}
                  placeholder={f.placeholder}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 resize-none"
                />
              </div>
            ))}

            <div>
              <label htmlFor="d-mbank" className="block font-bold text-slate-700 mb-1">MBank юрлица</label>
              <input id="d-mbank"
                type="text"
                value={settingsForm.mbankPhone}
                onChange={(e) => setSettingsForm({ ...settingsForm, mbankPhone: e.target.value })}
                placeholder="+996 555 00 00 00"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>

            <div>
              <label htmlFor="d-odengi" className="block font-bold text-slate-700 mb-1">О!Деньги юрлица</label>
              <input id="d-odengi"
                type="text"
                value={settingsForm.odengiPhone}
                onChange={(e) => setSettingsForm({ ...settingsForm, odengiPhone: e.target.value })}
                placeholder="+996 700 00 00 00"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>

            <div className="sm:col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row gap-4">
              <div className="size-28 shrink-0 self-center rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden">
                {settingsForm.qrImageUrl ? (
                  <img
                    src={resolveDonationLogoUrl(settingsForm.qrImageUrl)}
                    alt="QR-код для донатов"
                    className="size-full object-contain"
                  />
                ) : settingsForm.elqrPayload ? (
                  <QRCodeSVG value={settingsForm.elqrPayload} size={104} marginSize={1} />
                ) : (
                  <span className="text-slate-600 text-center px-2">QR-кода нет</span>
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-2.5">
                <p className="text-slate-700 leading-relaxed">
                  Загрузите картинку QR-кода из приложения банка или вставьте платёжную ссылку: код по
                  ней сайт нарисует сам.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="px-3 py-2 rounded-lg bg-[#1a4d3e] hover:bg-[#143d31] text-white font-bold cursor-pointer">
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
                  <label htmlFor="elqr-link" className="block font-bold text-slate-700 mb-1">
                    Платёжная ссылка ЭлQR
                  </label>
                  <input
                    id="elqr-link"
                    type="url"
                    value={settingsForm.elqrPayload}
                    onChange={(e) => setSettingsForm({ ...settingsForm, elqrPayload: e.target.value })}
                    placeholder="https://app.mbank.kg/qr/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="d-bank" className="block font-bold text-slate-700 mb-1">
                Банковские реквизиты (р/с, БИК, ИНН)
              </label>
              <textarea id="d-bank"
                rows={2}
                value={settingsForm.bankDetails}
                onChange={(e) => setSettingsForm({ ...settingsForm, bankDetails: e.target.value })}
                placeholder="ОАО «...», р/с ..., БИК ..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 resize-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="d-instr" className="block font-bold text-slate-700 mb-1">Инструкция спонсорам</label>
              <textarea id="d-instr"
                rows={2}
                value={settingsForm.instructions}
                onChange={(e) => setSettingsForm({ ...settingsForm, instructions: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 resize-none"
              />
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-800">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.entityAccounts}
                onChange={(e) => setSettingsForm({ ...settingsForm, entityAccounts: e.target.checked })}
                className="size-4 accent-[#1a4d3e] shrink-0"
              />
              Все счета, кошельки и QR-код оформлены на это юрлицо, а не на человека
            </label>
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.legalReviewed}
                onChange={(e) => setSettingsForm({ ...settingsForm, legalReviewed: e.target.checked })}
                className="size-4 accent-[#1a4d3e] shrink-0"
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

          <button
            type="submit"
            disabled={updateSettings.isPending}
            className="w-full py-2.5 rounded-xl bg-[#1a4d3e] hover:bg-[#143d31] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="size-3.5" />
            <span>
              {settingsSaved
                ? "Сохранено!"
                : updateSettings.isPending
                ? "Сохранение..."
                : "Сохранить"}
            </span>
          </button>
        </form>

        {/* Per-section Goals */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Target className="size-4 text-[#1a4d3e]" />
            <h3 className="text-sm font-black text-slate-900">
              Цели призового фонда по секциям (сом)
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Укажите целевую сумму для каждой секции (0 — без прогресс-бара цели).
          </p>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {(summary?.sections ?? []).map((s) => (
              <div
                key={s.sectionId}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-800 truncate">
                    №{s.sectionId}: {s.sectionTitle}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Собрано: <strong>{formatSom(s.raisedAmount)}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={goalDrafts[s.sectionId] ?? "0"}
                    onChange={(e) =>
                      setGoalDrafts({ ...goalDrafts, [s.sectionId]: e.target.value })
                    }
                    aria-label={`Цель, сом: ${s.sectionTitle}`}
                    className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs text-right"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveGoal(s.sectionId)}
                    className="px-2.5 py-1 rounded-lg bg-[#1a4d3e] hover:bg-[#143d31] text-white font-bold text-[11px] cursor-pointer"
                  >
                    {savedGoalId === s.sectionId ? "✓" : "Ок"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ExpensesPanel />
      <DonationJournal />
    </div>
  );
}
