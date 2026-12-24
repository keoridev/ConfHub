import { useState } from "react";
import { toast } from "sonner";
import {
  apiErrorMessage,
  formatDay,
  formatSom,
  useAdminCreateExpenseMutation,
  useAdminDonationReportQuery,
  useAdminVoidExpenseMutation,
} from "~features/donations/api/donationsApi";

const field = "w-full px-3 py-2 rounded-xl border border-slate-300 bg-white";
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bishkek" });
const emptyForm = () => ({ sectionId: 0, amount: "", purpose: "", recipient: "", documentRef: "", spentOn: today() });

/** Money spent from the prize funds; it feeds the public report */
export function ExpensesPanel() {
  const { data: report } = useAdminDonationReportQuery();
  const create = useAdminCreateExpenseMutation();
  const voidExpense = useAdminVoidExpenseMutation();
  const [form, setForm] = useState(emptyForm);

  const fund = report?.sections.find((s) => s.sectionId === form.sectionId);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    create.mutate(
      { ...form, amount: Number(form.amount) || 0 },
      {
        onSuccess: () => setForm(emptyForm()),
        onError: (err) => toast.error(apiErrorMessage(err, "Не удалось сохранить расход")),
      }
    );
  };

  const cancel = (id: number) => {
    const reason = window.prompt("Почему отменяете этот расход?")?.trim();
    if (!reason) return;
    voidExpense.mutate(
      { id, reason },
      { onError: (err) => toast.error(apiErrorMessage(err, "Не удалось отменить расход")) }
    );
  };

  return (
    <section className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-4 text-sm text-slate-800">
      <div>
        <h3 className="font-black text-slate-900">Расходы призовых фондов</h3>
        <p className="text-xs text-slate-600 mt-1">
          Сумма, назначение, дата и получатель сразу появляются в публичном отчёте. Номер документа видят только
          администраторы.
        </p>
      </div>

      <form onSubmit={submit} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs font-bold text-slate-700">
        <label className="space-y-1 sm:col-span-2 lg:col-span-1">
          <span className="block">Секция</span>
          <select
            required
            value={form.sectionId || ""}
            onChange={(e) => setForm({ ...form, sectionId: Number(e.target.value) })}
            className={field}
          >
            <option value="" disabled>
              Выберите секцию
            </option>
            {report?.sections.map((s) => (
              <option key={s.sectionId} value={s.sectionId}>
                {s.sectionTitle}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="block">Сумма, сом{fund && ` (остаток ${formatSom(fund.balance)})`}</span>
          <input
            type="number"
            required
            min={1}
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            className={field}
          />
        </label>
        <label className="space-y-1">
          <span className="block">Дата</span>
          <input
            type="date"
            required
            value={form.spentOn}
            onChange={(e) => setForm({ ...form, spentOn: e.target.value })}
            className={field}
          />
        </label>
        <label className="space-y-1">
          <span className="block">На что потрачено</span>
          <input
            required
            maxLength={300}
            value={form.purpose}
            onChange={(e) => setForm({ ...form, purpose: e.target.value })}
            placeholder="Приз за первое место"
            className={field}
          />
        </label>
        <label className="space-y-1">
          <span className="block">Кому (публикуется, нужно согласие человека)</span>
          <input
            maxLength={200}
            value={form.recipient}
            onChange={(e) => setForm({ ...form, recipient: e.target.value })}
            className={field}
          />
        </label>
        <label className="space-y-1">
          <span className="block">Документ (акт, ведомость, чек)</span>
          <input
            maxLength={120}
            value={form.documentRef}
            onChange={(e) => setForm({ ...form, documentRef: e.target.value })}
            className={field}
          />
        </label>
        <button
          type="submit"
          disabled={create.isPending}
          className="justify-self-start px-4 py-2.5 rounded-xl bg-[#1a4d3e] hover:bg-[#143d31] disabled:opacity-60 text-white cursor-pointer"
        >
          {create.isPending ? "Сохраняем…" : "Добавить расход"}
        </button>
      </form>

      {report && report.expenses.length > 0 && (
        <ul className="divide-y divide-slate-200 border-t border-slate-200">
          {report.expenses.map((e) => (
            <li key={e.id} className="py-3 flex items-start justify-between gap-4">
              <div className={`min-w-0 break-words ${e.voidedAt ? "text-slate-500" : ""}`}>
                <p className={`font-bold ${e.voidedAt ? "line-through" : ""}`}>
                  {formatSom(e.amount)}: {e.purpose}
                </p>
                <p className="text-xs">
                  {[formatDay(e.spentOn), e.recipient, e.documentRef, e.sectionTitle].filter(Boolean).join(", ")}
                </p>
                {e.voidedAt && <p className="text-xs">Отменён: {e.voidReason}</p>}
              </div>
              {!e.voidedAt && (
                <button
                  type="button"
                  onClick={() => cancel(e.id)}
                  className="shrink-0 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                >
                  Отменить
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
