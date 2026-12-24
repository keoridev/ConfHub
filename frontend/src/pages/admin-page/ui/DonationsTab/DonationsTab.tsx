import { useState, useEffect } from "react";
import {
  Heart,
  Check,
  X,
  Trash2,
  Settings,
  Target,
  Save,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { apiClient } from "~shared/lib/api/client";
import {
  useAdminDonationsQuery,
  useDonationSummaryQuery,
  useAdminUpdateDonationStatusMutation,
  useAdminDeleteDonationMutation,
  useAdminUpdateDonationSettingsMutation,
  useAdminUpdateSectionGoalMutation,
  PAYMENT_METHOD_LABELS,
  formatSom,
  type DonationSettings,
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

export function DonationsTab() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sectionFilter, setSectionFilter] = useState<number>(0);

  const { data: donations = [], isLoading } = useAdminDonationsQuery(statusFilter, sectionFilter);
  const { data: summary } = useDonationSummaryQuery();

  const updateStatus = useAdminUpdateDonationStatusMutation();
  const deleteDonation = useAdminDeleteDonationMutation();
  const updateSettings = useAdminUpdateDonationSettingsMutation();
  const updateGoal = useAdminUpdateSectionGoalMutation();

  const [settingsForm, setSettingsForm] = useState<DonationSettings>({
    enabled: true,
    recipientName: "Оргкомитет конференции МУИТ",
    mbankPhone: "",
    odengiPhone: "",
    elqrPayload: "",
    qrImageUrl: "",
    bankDetails: "",
    instructions: "",
  });
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [goalDrafts, setGoalDrafts] = useState<Record<number, string>>({});
  const [savedGoalId, setSavedGoalId] = useState<number | null>(null);

  useEffect(() => {
    if (summary?.settings) {
      setSettingsForm(summary.settings);
    }
    if (summary?.sections) {
      const drafts: Record<number, string> = {};
      summary.sections.forEach((s) => {
        drafts[s.sectionId] = String(s.goalAmount || 0);
      });
      setGoalDrafts(drafts);
    }
  }, [summary]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings.mutateAsync(settingsForm);
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2000);
  };

  const handleSaveGoal = async (sectionId: number) => {
    const val = Math.max(0, parseInt(goalDrafts[sectionId] || "0", 10) || 0);
    await updateGoal.mutateAsync({ sectionId, goalAmount: val });
    setSavedGoalId(sectionId);
    setTimeout(() => setSavedGoalId(null), 1500);
  };

  const pendingCount = donations.filter((d) => d.status === "pending").length;

  return (
    <div className="space-y-6">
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
          <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
            Ожидают проверки
          </span>
          <p className="text-2xl font-black text-amber-700 mt-1">{pendingCount}</p>
          <span className="text-xs text-slate-500">
            Сверьте поступление в MBank / ЭлQR и нажмите «Подтвердить»
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Статус блока на сайте
          </span>
          <p className="text-lg font-black text-slate-800 mt-1">
            {settingsForm.enabled ? "Включён (виден всем)" : "Скрыт с главной"}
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
            <select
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

        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">Загрузка...</div>
          ) : donations.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Заявок на донат пока нет.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-extrabold">
                <tr>
                  <th className="px-3 py-2.5">Код / Дата</th>
                  <th className="px-3 py-2.5">Секция</th>
                  <th className="px-3 py-2.5">Спонсор</th>
                  <th className="px-3 py-2.5">Сумма / Метод</th>
                  <th className="px-3 py-2.5">Чек / Комментарий</th>
                  <th className="px-3 py-2.5">Статус</th>
                  <th className="px-3 py-2.5 text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {donations.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#1a4d3e]">DON-{d.id}</span>
                      <div className="text-[10px] text-slate-500">
                        {new Date(d.createdAt).toLocaleString("ru-RU", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Asia/Bishkek",
                        })}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 max-w-[200px]">
                      <span className="font-semibold text-slate-800 line-clamp-2">
                        №{d.sectionId}: {d.sectionTitle}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-start gap-2.5">
                        {d.donorLogoUrl && (
                          <AdminLogoThumb url={d.donorLogoUrl} alt={d.donorOrg || d.donorName} />
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900">
                            {d.donorName}
                            {d.isAnonymous && (
                              <span className="ml-1 text-[10px] text-slate-400 font-normal">
                                (анон.)
                              </span>
                            )}
                          </div>
                          {d.donorRole && (
                            <div className="text-[10px] font-semibold text-slate-700">
                              {d.donorRole}
                            </div>
                          )}
                          {d.donorOrg && (
                            <div className="text-[10px] text-slate-500">{d.donorOrg}</div>
                          )}
                          {d.donorContact && (
                            <div className="text-[10px] text-slate-500 font-mono">
                              {d.donorContact}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-black text-[#1a4d3e]">{formatSom(d.amount)}</div>
                      <div className="text-[10px] text-slate-500">
                        {PAYMENT_METHOD_LABELS[d.paymentMethod] || d.paymentMethod}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 max-w-[220px]">
                      {d.paymentReference && (
                        <div className="font-mono text-[11px] font-semibold text-slate-800">
                          Чек: {d.paymentReference}
                        </div>
                      )}
                      {d.message && (
                        <div className="text-[11px] text-slate-600 italic line-clamp-2">
                          «{d.message}»
                        </div>
                      )}
                      {!d.paymentReference && !d.message && (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {d.status === "confirmed" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                          <CheckCircle2 className="size-3" />
                          Подтверждён
                        </span>
                      )}
                      {d.status === "pending" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[10px]">
                          <Clock className="size-3" />
                          Ожидает
                        </span>
                      )}
                      {d.status === "rejected" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-bold text-[10px]">
                          <XCircle className="size-3" />
                          Отклонён
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        {d.status !== "confirmed" && (
                          <button
                            type="button"
                            onClick={() => updateStatus.mutate({ id: d.id, status: "confirmed" })}
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
                            title="Подтвердить поступление"
                          >
                            <Check className="size-3.5" />
                          </button>
                        )}
                        {d.status !== "rejected" && (
                          <button
                            type="button"
                            onClick={() => updateStatus.mutate({ id: d.id, status: "rejected" })}
                            className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 cursor-pointer"
                            title="Отклонить"
                          >
                            <X className="size-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Удалить запись DON-${d.id}?`)) {
                              deleteDonation.mutate(d.id);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                          title="Удалить"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Two columns: Payment Requisites + Per-Section Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Settings */}
        <form
          onSubmit={handleSaveSettings}
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Settings className="size-4 text-[#1a4d3e]" />
              <h3 className="text-sm font-black text-slate-900">Реквизиты приёма донатов</h3>
            </div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.enabled}
                onChange={(e) => setSettingsForm({ ...settingsForm, enabled: e.target.checked })}
                className="size-4 accent-[#1a4d3e]"
              />
              <span>Показывать на сайте</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Получатель</label>
              <input
                type="text"
                value={settingsForm.recipientName}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, recipientName: e.target.value })
                }
                placeholder="Оргкомитет конференции МУИТ"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Номер MBank</label>
              <input
                type="text"
                value={settingsForm.mbankPhone}
                onChange={(e) => setSettingsForm({ ...settingsForm, mbankPhone: e.target.value })}
                placeholder="+996 555 00 00 00"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Номер О!Деньги</label>
              <input
                type="text"
                value={settingsForm.odengiPhone}
                onChange={(e) => setSettingsForm({ ...settingsForm, odengiPhone: e.target.value })}
                placeholder="+996 700 00 00 00"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Ссылка ЭлQR / Платёжной страницы (необяз.)
              </label>
              <input
                type="text"
                value={settingsForm.elqrPayload}
                onChange={(e) => setSettingsForm({ ...settingsForm, elqrPayload: e.target.value })}
                placeholder="https://app.mbank.kg/qr/..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                URL картинки QR-кода ЭлQR (необяз.)
              </label>
              <input
                type="text"
                value={settingsForm.qrImageUrl}
                onChange={(e) => setSettingsForm({ ...settingsForm, qrImageUrl: e.target.value })}
                placeholder="https://confhub.kg/elqr.png"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Банковские реквизиты (р/с, БИК, ИНН)
              </label>
              <textarea
                rows={2}
                value={settingsForm.bankDetails}
                onChange={(e) => setSettingsForm({ ...settingsForm, bankDetails: e.target.value })}
                placeholder="ОАО «...», р/с ..., БИК ..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 resize-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Инструкция спонсорам</label>
              <textarea
                rows={2}
                value={settingsForm.instructions}
                onChange={(e) => setSettingsForm({ ...settingsForm, instructions: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 resize-none"
              />
            </div>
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
                : "Сохранить реквизиты"}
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
                    className="w-24 px-2 py-1 rounded-lg border border-slate-300 bg-white font-mono text-xs text-right"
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
    </div>
  );
}

