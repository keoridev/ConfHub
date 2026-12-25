import { useMemo, useState } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import {
  buildSlots,
  formatDayLabel,
  minutesToClock,
  toLocalDayMinutes,
  useScheduleSettingsQuery,
} from "~entities/conference";
import { useReviewTalkMutation, useRoomsQuery, useTalksQuery } from "~entities/talk/api/queries";
import type { Talk } from "~entities/talk/model/types";
import { roomLabel } from "~shared/lib/roomLabel";

// Last room and day used when approving, kept per browser so the next approval starts there
const LAST_KEY = "conf_hub_jury_last_approve";

function readLast(): { roomId?: string; date?: string } {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) || "null") ?? {};
  } catch {
    return {};
  }
}

function saveLast(choice: { roomId: string; date: string }) {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify(choice));
  } catch {
    // storage unavailable (private mode): just don't remember
  }
}

const slotOf = (talk: Talk) => {
  if (!talk.startTime || !talk.endTime) return null;
  const start = toLocalDayMinutes(talk.startTime);
  const end = toLocalDayMinutes(talk.endTime);
  return { day: start.day, slot: `${minutesToClock(start.minutes)} - ${minutesToClock(end.minutes)}` };
};

export function ApproveForm({ talk, onDone }: { talk: Talk; onDone: () => void }) {
  const { settings: schedule } = useScheduleSettingsQuery();
  const { data: rooms = [] } = useRoomsQuery();
  const { data: approved = [] } = useTalksQuery(1);
  const review = useReviewTalkMutation();
  const own = useMemo(() => slotOf(talk), [talk]);
  const [last] = useState(readLast);

  const [chosenRoom, setRoom] = useState(talk.room ? String(talk.room.id) : last.roomId ?? "");
  const [chosenDate, setDate] = useState(own?.day ?? last.date ?? "");
  const [chosenSlot, setSlot] = useState(own?.slot ?? "");
  const [isKeynote, setIsKeynote] = useState(Boolean(talk.isKeynote));

  // A remembered room or day may be gone since
  const roomId = rooms.some((r) => String(r.id) === chosenRoom) ? chosenRoom : String(rooms[0]?.id ?? "");
  const days = own && !schedule.days.includes(own.day) ? [own.day, ...schedule.days] : schedule.days;
  const date = days.includes(chosenDate) ? chosenDate : days[0] ?? "";

  const busy = useMemo(
    () =>
      approved
        .filter((t) => t.id !== talk.id && String(t.room?.id) === roomId && t.startTime && t.endTime)
        .map((t) => ({ t, start: toLocalDayMinutes(t.startTime!), end: toLocalDayMinutes(t.endTime!) }))
        .filter(({ start }) => start.day === date)
        .map(({ t, start, end }) => ({ start: start.minutes, end: end.minutes, title: t.title }))
        .sort((a, b) => a.start - b.start),
    [approved, talk.id, roomId, date]
  );

  const minutes = isKeynote ? schedule.keynoteMinutes : schedule.talkMinutes;
  const slots = useMemo(() => {
    const free = buildSlots(schedule, minutes, busy);
    // While moving a talk its present time stays available, if the length has not changed
    const isSame = own && own.day === date && String(talk.room?.id) === roomId && isKeynote === Boolean(talk.isKeynote);
    return isSame && !free.includes(own.slot) ? [...free, own.slot].sort() : free;
  }, [schedule, minutes, busy, own, date, roomId, isKeynote, talk]);
  const slot = slots.includes(chosenSlot) ? chosenSlot : slots[0] ?? "";
  const room = rooms.find((r) => String(r.id) === roomId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId || !date || !slot) return;
    const [from, to] = slot.split(" - ");
    try {
      // One request: approval, slot and key-talk mark are saved together
      await review.mutateAsync({
        id: talk.id,
        data: {
          status: "approved",
          roomId: Number(roomId),
          startTime: new Date(`${date}T${from}:00+06:00`).toISOString(),
          endTime: new Date(`${date}T${to}:00+06:00`).toISOString(),
          isKeynote,
        },
      });
      saveLast({ roomId, date });
      toast.success(`Доклад в программе: ${formatDayLabel(date)}, ${from}, ${roomLabel(room?.name ?? "")}`);
      onDone();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || "Решение не сохранилось. Попробуйте ещё раз.");
    }
  };

  const choice = (isOn: boolean) =>
    `min-h-11 px-3 rounded-lg font-semibold tabular-nums cursor-pointer transition-colors ${
      isOn ? "bg-brand text-white" : "bg-brand/8 hover:bg-brand/16"
    }`;

  if (rooms.length === 0) {
    return (
      <p className="p-7 leading-relaxed">
        Пока нет ни одной аудитории. Попросите оргкомитет добавить их в управлении, вкладка «Аудитории».
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="flex-1 min-h-0 flex flex-col">
      <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-7">
        <div>
          <label htmlFor="approve-room" className="font-bold">
            Аудитория
          </label>
          <select id="approve-room" data-autofocus value={roomId} onChange={(e) => setRoom(e.target.value)} className="field mt-2 cursor-pointer">
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {roomLabel(r.name)}
                {r.capacity ? `, мест: ${r.capacity}` : ""}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className="font-bold">День</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {days.map((d) => (
              <button key={d} type="button" aria-pressed={d === date} onClick={() => setDate(d)} className={choice(d === date)}>
                {formatDayLabel(d)}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex gap-3 items-start cursor-pointer">
          <input
            type="checkbox"
            checked={isKeynote}
            onChange={(e) => setIsKeynote(e.target.checked)}
            className="mt-0.5 size-6 shrink-0 accent-brand cursor-pointer"
          />
          <span>
            <span className="font-bold flex items-center gap-1.5">
              <Star aria-hidden className={`size-4 text-gold-strong ${isKeynote ? "fill-current" : ""}`} />
              Ключевой доклад секции
            </span>
            <span className="block text-sm text-brand/80">
              {schedule.keynoteMinutes} минут вместо {schedule.talkMinutes}. Обычно один на секцию.
            </span>
          </span>
        </label>

        <fieldset>
          <legend className="font-bold">Свободное время, по {minutes} минут</legend>
          {slots.length === 0 ? (
            <p className="mt-2 rounded-xl bg-red-50 text-red-900 p-4">
              В этой аудитории на этот день места нет. Выберите другой день или другую аудиторию.
            </p>
          ) : (
            <div className="mt-2 grid grid-cols-4 gap-2">
              {slots.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === slot}
                  aria-label={s.replace(" - ", "–")}
                  onClick={() => setSlot(s)}
                  className={choice(s === slot)}
                >
                  {s.split(" - ")[0]}
                </button>
              ))}
            </div>
          )}
        </fieldset>

        {busy.length > 0 && (
          <details>
            <summary className="font-semibold cursor-pointer underline underline-offset-4">
              Что уже стоит в этой аудитории ({busy.length})
            </summary>
            <ul className="mt-3 space-y-2 text-sm">
              {busy.map((b) => (
                <li key={b.start} className="flex gap-3">
                  <span className="font-semibold tabular-nums shrink-0">
                    {minutesToClock(b.start)}–{minutesToClock(b.end)}
                  </span>
                  <span className="text-brand/85">{b.title}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <div className="p-5 sm:px-7 border-t border-brand/15">
        {slot && (
          <p className="mb-3">
            Выступление: <strong>{formatDayLabel(date)}, {slot.replace(" - ", "–")}</strong>, {roomLabel(room?.name ?? "")}
          </p>
        )}
        <button type="submit" disabled={!slot || review.isPending} className="btn-brand w-full">
          {review.isPending ? "Сохраняем…" : talk.status === "approved" ? "Сохранить новое время" : "Одобрить доклад"}
        </button>
      </div>
    </form>
  );
}
