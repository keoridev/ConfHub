import { Bell, BellRing } from "lucide-react";
import type { Talk } from "~entities/talk/model/types";
import { leadLabel, useReminder } from "../model/useReminder";

/** One-tap reminder in a list of talks; hidden for talks that have already started */
export function ReminderBell({ talk }: { talk: Talk }) {
  const reminder = useReminder(talk);
  if (!reminder.isAvailable) return null;
  const isOn = reminder.lead !== null;
  const Icon = isOn ? BellRing : Bell;
  const label = isOn ? `Напомним за ${leadLabel(reminder.lead!)}. Убрать напоминание` : "Напомнить о докладе";
  return (
    <button
      type="button"
      aria-pressed={isOn}
      aria-label={`${label}: ${talk.title}`}
      title={label}
      disabled={reminder.isPending}
      onClick={reminder.toggle}
      className={`size-11 shrink-0 rounded-full flex items-center justify-center cursor-pointer transition-colors disabled:opacity-60 ${
        isOn ? "bg-gold text-brand-deep" : "text-brand/75 hover:bg-brand/8 hover:text-brand"
      }`}
    >
      <Icon key={String(isOn)} aria-hidden className={`size-5 ${isOn ? "bell-ring" : ""}`} />
    </button>
  );
}
