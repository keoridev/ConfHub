import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { formatDayLabel, formatFullDay, minutesToClock } from "~entities/conference";
import type { Talk } from "~entities/talk/model/types";
import { getSectionMeta, pathKeys, sectionInk } from "~shared/lib";
import { roomLabel } from "~shared/lib/roomLabel";
import type { TimedTalk } from "../model/timed";

const NO_ROOM = "Без аудитории";
const PX_PER_MINUTE = 7;
const MAX_GAP = 44; // a lunch break needs no more room than this

/** Rooms side by side, time from top to bottom: shows what runs at the same moment. With `onOpen` a talk opens in place. */
export function ProgramGrid({ timed, onOpen }: { timed: TimedTalk[]; onOpen?: (talk: Talk) => void }) {
  const days = [...new Set(timed.map((t) => t.day))];
  return (
    <div className="space-y-12">
      {days.map((day) => (
        <DayGrid key={day} day={day} talks={timed.filter((t) => t.day === day)} onOpen={onOpen} />
      ))}
    </div>
  );
}

function DayGrid({ day, talks, onOpen }: { day: string; talks: TimedTalk[]; onOpen?: (talk: Talk) => void }) {
  const rooms = [...new Set(talks.map((t) => t.talk.room?.name ?? NO_ROOM))].sort((a, b) =>
    a.localeCompare(b, "ru", { numeric: true })
  );
  // Rows are the stretches between moments when something starts or ends
  const marks = [...new Set(talks.flatMap((t) => [t.start, t.end]))].sort((a, b) => a - b);
  const rows = marks.slice(0, -1).map((mark, i) => {
    const length = (marks[i + 1] - mark) * PX_PER_MINUTE;
    const isBusy = talks.some((t) => t.start < marks[i + 1] && t.end > mark);
    return `${isBusy ? length : Math.min(length, MAX_GAP)}px`;
  });
  const starts = marks.filter((m) => talks.some((t) => t.start === m));
  const row = (minute: number) => marks.indexOf(minute) + 2;

  return (
    <section aria-labelledby={`grid-${day}`}>
      <h2 id={`grid-${day}`} className="font-display font-semibold text-2xl tracking-tight text-brand">
        {formatFullDay(day)}, {formatDayLabel(day).split(", ")[0]}
      </h2>
      <div className="mt-4 overflow-x-auto rounded-xl bg-white">
        <div
          className="grid gap-x-2 px-3 pb-4"
          style={{
            gridTemplateColumns: `4rem repeat(${rooms.length}, minmax(11rem, 1fr))`,
            gridTemplateRows: `auto ${rows.join(" ")}`,
          }}
        >
          {rooms.map((room, i) => (
            <p key={room} className="py-3 px-1 font-bold text-brand" style={{ gridColumn: i + 2, gridRow: 1 }}>
              {room === NO_ROOM ? room : roomLabel(room)}
            </p>
          ))}
          {starts.map((mark) => (
            <span
              key={`line-${mark}`}
              aria-hidden
              className="border-t border-brand/15"
              style={{ gridColumn: "1 / -1", gridRow: row(mark) }}
            />
          ))}
          {starts.map((mark) => (
            <span
              key={mark}
              className="pt-1 text-sm font-semibold tabular-nums text-brand/80"
              style={{ gridColumn: 1, gridRow: row(mark) }}
            >
              {minutesToClock(mark)}
            </span>
          ))}
          {talks.map(({ talk, start, end }) => (
            <Link
              key={talk.id}
              to={pathKeys.talk.build(String(talk.id))}
              viewTransition
              onClick={(e) => {
                if (!onOpen || e.metaKey || e.ctrlKey) return;
                e.preventDefault();
                onOpen(talk);
              }}
              title={`${talk.title}. ${talk.speakerName}. ${getSectionMeta(talk.section?.title ?? "").shortTitle}`}
              className="m-0.5 rounded-lg px-2.5 py-1.5 text-white overflow-hidden transition-[filter] hover:brightness-110"
              style={{
                gridColumn: rooms.indexOf(talk.room?.name ?? NO_ROOM) + 2,
                gridRow: `${row(start)} / ${row(end)}`,
                backgroundColor: sectionInk(talk.section ?? { id: talk.sectionId }),
              }}
            >
              <span className={`block text-sm font-semibold leading-snug ${end - start < 15 ? "line-clamp-2" : "line-clamp-3"}`}>
                {talk.isKeynote && <Star aria-label="Ключевой доклад" className="inline size-3.5 mr-1 -mt-0.5 fill-current" />}
                {talk.title}
              </span>
              <span className="block text-xs mt-0.5 truncate">{talk.speakerName}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
