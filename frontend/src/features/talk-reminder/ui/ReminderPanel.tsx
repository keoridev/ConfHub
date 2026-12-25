import { useId } from "react";
import { BellRing, CalendarPlus } from "lucide-react";
import type { Talk } from "~entities/talk/model/types";
import { downloadTalkCalendar } from "../model/calendar";
import { DEFAULT_LEAD, LEADS, leadLabel, useReminder } from "../model/useReminder";

/** Reminder settings on the page of a talk */
export function ReminderPanel({ talk }: { talk: Talk }) {
  const reminder = useReminder(talk);
  const selectId = useId();
  if (!reminder.isAvailable) return null;
  const isOn = reminder.lead !== null;

  return (
    <div className="space-y-3">
      {isOn ? (
        <div className="rounded-xl bg-gold/25 p-4 text-brand">
          <p className="flex items-center gap-2 font-bold">
            <BellRing aria-hidden className="size-5 bell-ring" />
            Напоминание включено
          </p>
          <label htmlFor={selectId} className="block mt-3 text-sm">
            Напомнить до начала за
          </label>
          <div className="mt-1 flex gap-2">
            <select
              id={selectId}
              value={reminder.lead!}
              disabled={reminder.isPending}
              onChange={(e) => reminder.set(Number(e.target.value))}
              className="flex-1 min-w-0 h-11 px-3 rounded-lg bg-white border border-brand/30 font-semibold"
            >
              {LEADS.map((m) => (
                <option key={m} value={m}>
                  {leadLabel(m)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={reminder.remove}
              disabled={reminder.isPending}
              className="h-11 px-3 font-semibold underline underline-offset-4 cursor-pointer"
            >
              Убрать
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => reminder.set(DEFAULT_LEAD)}
          disabled={reminder.isPending}
          className="btn-gold w-full"
        >
          <BellRing aria-hidden className="size-5" />
          {reminder.isPending ? "Включаем…" : "Напомнить о докладе"}
        </button>
      )}
      {talk.startTime && talk.endTime && (
        <button
          type="button"
          onClick={() => downloadTalkCalendar(talk, reminder.lead ?? DEFAULT_LEAD)}
          className="btn-line w-full"
        >
          <CalendarPlus aria-hidden className="size-5" />
          Добавить в календарь
        </button>
      )}
    </div>
  );
}
