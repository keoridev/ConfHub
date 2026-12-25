import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarX, Printer } from "lucide-react";
import { formatDayLabel, minutesToClock } from "~entities/conference";
import type { Room, Section, Talk } from "~entities/talk/model/types";
import { PrintProgramModal } from "~features/print-program";
import { pathKeys, plural, talksCount } from "~shared/lib";
import { roomLabel } from "~shared/lib/roomLabel";
import { timedTalk, type TimedTalk } from "~widgets/schedule/model/timed";
import { ProgramGrid } from "~widgets/schedule/ui/ProgramGrid";
import { Panel, TabHeader } from "./parts";
import { TalkWindow } from "./TalkWindow";

const LONG_GAP = 15;

/** What stands in which room and where there are still holes */
export function ScheduleTab({ talks, rooms, sections }: { talks: Talk[]; rooms: Room[]; sections: Section[] }) {
  const [params, setParams] = useSearchParams();
  const [openId, setOpenId] = useState<number | null>(null);
  const [isPrintOpen, setIsPrintOpen] = useState(false);

  const approved = useMemo(() => talks.filter((t) => t.status === "approved"), [talks]);
  const timed = useMemo(() => approved.map(timedTalk).filter((t): t is TimedTalk => t !== null), [approved]);
  const days = [...new Set(timed.map((t) => t.day))].sort();
  const day = days.find((d) => d === params.get("day")) ?? days[0];
  const today = timed.filter((t) => t.day === day);
  const waiting = approved.length - timed.length;
  const open = talks.find((t) => t.id === openId);

  return (
    <>
      <TabHeader
        title="Расписание"
        text="Аудитории рядом, время сверху вниз: видно, что идёт одновременно и где свободно. Нажмите на доклад, чтобы открыть его."
      >
        <button type="button" onClick={() => setIsPrintOpen(true)} className="btn-line">
          <Printer aria-hidden className="size-5" />
          Напечатать программу
        </button>
      </TabHeader>

      {waiting > 0 && (
        <div className="rounded-2xl bg-amber-50 text-amber-950 px-5 py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="font-semibold">
            {plural(waiting, "одобренный доклад ещё не стоит", "одобренных доклада ещё не стоят", "одобренных докладов ещё не стоят")} в расписании
          </p>
          <Link to={`${pathKeys.jury}?status=approved`} className="btn-line min-h-11!">
            Назначить время
          </Link>
        </div>
      )}

      {timed.length === 0 ? (
        <Panel>
          <CalendarX aria-hidden className="size-10" strokeWidth={1.5} />
          <h2 className="mt-4 font-display font-semibold text-2xl tracking-tight">Расписание пока пустое</h2>
          <p className="mt-2 mb-5 text-brand/85 max-w-xl">
            Доклад попадает сюда, когда жюри одобряет заявку и выбирает аудиторию и время.
          </p>
          <Link to={pathKeys.jury} className="btn-gold">
            Открыть заявки
          </Link>
        </Panel>
      ) : (
        <>
          {days.length > 1 && (
            <div role="group" aria-label="День" className="flex gap-2 overflow-x-auto py-1 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none]">
              {days.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={d === day}
                  onClick={() => setParams({ tab: "schedule", day: d }, { replace: true, preventScrollReset: true })}
                  className={`shrink-0 h-11 px-4 rounded-full font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    d === day ? "bg-brand text-white" : "bg-white hover:bg-brand/10"
                  }`}
                >
                  {formatDayLabel(d)}
                  <span className="ml-2 text-sm opacity-85 tabular-nums">{timed.filter((t) => t.day === d).length}</span>
                </button>
              ))}
            </div>
          )}
          <ProgramGrid timed={today} onOpen={(t) => setOpenId(t.id)} />
          <Panel title="Загрузка аудиторий" text="За выбранный день.">
            <ul className="divide-y divide-brand/12 -mb-3">
              {rooms.map((r) => (
                <RoomLoad key={r.id} room={r} talks={today.filter((t) => t.talk.room?.id === r.id)} />
              ))}
            </ul>
          </Panel>
        </>
      )}

      {open && <TalkWindow talk={open} onClose={() => setOpenId(null)} />}
      <PrintProgramModal
        isOpen={isPrintOpen}
        onClose={() => setIsPrintOpen(false)}
        talks={timed.map((t) => t.talk)}
        sections={sections}
      />
    </>
  );
}

function RoomLoad({ room, talks }: { room: Room; talks: TimedTalk[] }) {
  const sorted = [...talks].sort((a, b) => a.start - b.start);
  const gaps = sorted.slice(1).flatMap((t, i) => {
    const from = Math.max(...sorted.slice(0, i + 1).map((x) => x.end));
    return t.start - from >= LONG_GAP ? [`${minutesToClock(from)}–${minutesToClock(t.start)}`] : [];
  });
  return (
    <li className="py-3 grid sm:grid-cols-[12rem_1fr] gap-x-6">
      <span className="font-bold">{roomLabel(room.name)}</span>
      <span className="text-brand/85">
        {sorted.length === 0 ? (
          "Свободна весь день"
        ) : (
          <>
            {talksCount(sorted.length)}, с {minutesToClock(sorted[0].start)} до {minutesToClock(Math.max(...sorted.map((t) => t.end)))}
            {gaps.length > 0 && `. Свободно ${gaps.join(", ")}`}
          </>
        )}
      </span>
    </li>
  );
}
