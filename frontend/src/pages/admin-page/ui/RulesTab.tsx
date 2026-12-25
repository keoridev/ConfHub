import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_SCHEDULE,
  buildSlots,
  formatDayLabel,
  isSubmissionOpen,
  useSaveScheduleMutation,
  useScheduleSettingsQuery,
  type ScheduleSettings,
} from "~entities/conference";
import { plural } from "~shared/lib";
import { apiError } from "~shared/lib/apiError";
import { Field } from "~shared/ui";
import { useUnsaved } from "../model/useUnsaved";
import { IconButton, Panel, SaveBar, TabHeader } from "./parts";

function problem(s: ScheduleSettings): string | null {
  if (!s.submissionsUntil) return "Укажите последний день приёма заявок";
  if (s.days.length === 0) return "Добавьте хотя бы один день докладов";
  if (s.days.some((d) => !d)) return "Заполните дату у каждого дня";
  if (!s.dayStart || !s.dayEnd || s.dayStart >= s.dayEnd) return "Начало дня должно быть раньше конца";
  if (s.talkMinutes < 5 || s.talkMinutes > 60) return "Обычный доклад: от 5 до 60 минут";
  if (s.keynoteMinutes < 5 || s.keynoteMinutes > 90) return "Ключевой доклад: от 5 до 90 минут";
  if (s.lunchStart || s.lunchEnd) {
    if (!s.lunchStart || !s.lunchEnd || s.lunchStart >= s.lunchEnd) return "Обед должен начинаться раньше, чем заканчивается";
    if (s.lunchStart < s.dayStart || s.lunchEnd > s.dayEnd) return "Обед должен быть внутри рабочего дня";
  }
  return null;
}

/** The timetable frame: from it the jury gets the list of free times */
export function RulesTab() {
  const { settings, conferenceId, isLoading } = useScheduleSettingsQuery();
  const save = useSaveScheduleMutation();
  const [form, setForm] = useState<ScheduleSettings>(settings);
  useEffect(() => setForm(settings), [settings]);

  const set = <K extends keyof ScheduleSettings>(key: K, value: ScheduleSettings[K]) => setForm((f) => ({ ...f, [key]: value }));
  const hasLunch = Boolean(form.lunchStart || form.lunchEnd);
  const error = problem(form);
  const slots = useMemo(() => (error ? [] : buildSlots(form, form.talkMinutes)), [form, error]);
  const isDirty = JSON.stringify(form) !== JSON.stringify(settings);
  const guard = useUnsaved(isDirty);
  const isOpen = Boolean(form.submissionsUntil) && isSubmissionOpen(form.submissionsUntil);

  const submit = async () => {
    if (error || !conferenceId) return;
    try {
      await save.mutateAsync({ conferenceId, settings: form });
      toast.success("Сохранено. Жюри уже видит новое время.");
    } catch (err) {
      toast.error(apiError(err, "Не сохранилось. Проверьте связь и попробуйте ещё раз."));
    }
  };
  const addDay = () => {
    const last = form.days[form.days.length - 1];
    const next = last ? new Date(`${last}T12:00:00Z`) : new Date();
    if (last) next.setUTCDate(next.getUTCDate() + 1);
    set("days", [...form.days, next.toISOString().slice(0, 10)]);
  };
  const time = (key: "dayStart" | "dayEnd" | "lunchStart" | "lunchEnd") => (
    <input type="time" className="field" value={form[key]} onChange={(e) => set(key, e.target.value)} />
  );
  const minutes = (key: "talkMinutes" | "keynoteMinutes", max: number) => (
    <input type="number" min={5} max={max} className="field" value={form[key] || ""} onChange={(e) => set(key, Number(e.target.value))} />
  );

  if (isLoading) return <div role="status" aria-label="Загрузка" className="h-96 rounded-2xl bg-white animate-pulse" />;

  return (
    <>
      <TabHeader
        title="Дни и время"
        text="До какого дня принимаются заявки, в какие дни и часы идут доклады. Если доклад уже стоит в расписании, его время не изменится."
      />

      <div className="grid xl:grid-cols-2 gap-6 items-start">
        <Panel title="Приём заявок">
          <Field label="Последний день приёма">
            <input type="date" className="field" value={form.submissionsUntil} onChange={(e) => set("submissionsUntil", e.target.value)} />
          </Field>
          <p className={`mt-4 rounded-xl p-4 leading-relaxed ${isOpen ? "bg-emerald-50 text-emerald-950" : "bg-amber-50 text-amber-950"}`}>
            <strong className="block">{isOpen ? "Приём открыт" : "Приём закрыт"}</strong>
            После этого дня новую заявку подать нельзя, но исправить уже поданную можно. Вы сможете добавить доклад в любое время.
          </p>
        </Panel>

        <Panel title="Дни докладов">
          <ul className="space-y-2.5">
            {form.days.map((day, i) => (
              <li key={i} className="flex items-center gap-3">
                <input
                  type="date"
                  aria-label={`День ${i + 1}`}
                  className="field flex-1"
                  value={day}
                  onChange={(e) => set("days", form.days.map((d, j) => (j === i ? e.target.value : d)))}
                />
                <span className="w-24 shrink-0 text-brand/80 max-sm:hidden">{day && formatDayLabel(day)}</span>
                <IconButton
                  label={`Удалить день ${i + 1}`}
                  isDanger
                  disabled={form.days.length === 1}
                  onClick={() => set("days", form.days.filter((_, j) => j !== i))}
                >
                  <Trash2 aria-hidden className="size-5" />
                </IconButton>
              </li>
            ))}
          </ul>
          <button type="button" className="btn-line mt-4" onClick={addDay} disabled={form.days.length >= 14}>
            <CalendarPlus aria-hidden className="size-5" />
            Добавить день
          </button>
        </Panel>

        <Panel title="Рабочий день">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Начало">{time("dayStart")}</Field>
            <Field label="Конец">{time("dayEnd")}</Field>
          </div>
          <label className="mt-5 min-h-11 flex items-center gap-3 font-bold cursor-pointer">
            <input
              type="checkbox"
              className="size-5 accent-brand"
              checked={hasLunch}
              onChange={(e) =>
                setForm((f) => ({ ...f, lunchStart: e.target.checked ? "12:00" : "", lunchEnd: e.target.checked ? "13:00" : "" }))
              }
            />
            Есть обеденный перерыв
          </label>
          {hasLunch && (
            <div className="mt-2 grid grid-cols-2 gap-4">
              <Field label="Обед с">{time("lunchStart")}</Field>
              <Field label="Обед до">{time("lunchEnd")}</Field>
            </div>
          )}
        </Panel>

        <Panel title="Длина выступления">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Обычный доклад" hint="минут">
              {minutes("talkMinutes", 60)}
            </Field>
            <Field label="Ключевой доклад" hint="минут, идёт первым">
              {minutes("keynoteMinutes", 90)}
            </Field>
          </div>
          <div className="mt-5 pt-5 border-t border-brand/12">
            {error ? (
              <p className="font-semibold text-red-700">{error}</p>
            ) : (
              <>
                <p>
                  <strong>{plural(slots.length, "доклад помещается", "доклада помещаются", "докладов помещаются")}</strong> в одну аудиторию за
                  день. Жюри увидит такое время:
                </p>
                <p className="mt-2 text-brand/85 tabular-nums">
                  {slots.slice(0, 6).map((s) => s.split(" - ")[0]).join(", ")}
                  {slots.length > 6 && ` и дальше до ${slots[slots.length - 1].split(" - ")[1]}`}
                </p>
              </>
            )}
          </div>
        </Panel>
      </div>

      {JSON.stringify(form) !== JSON.stringify(DEFAULT_SCHEDULE) && (
        <button type="button" className="font-semibold min-h-11 underline underline-offset-4 cursor-pointer" onClick={() => setForm(DEFAULT_SCHEDULE)}>
          Вернуть стандартные настройки
        </button>
      )}
      <SaveBar isDirty={isDirty} isSaving={save.isPending} error={error} onSave={submit} onReset={() => setForm(settings)} />
      {guard}
    </>
  );
}
