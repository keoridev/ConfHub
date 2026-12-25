import { formatFullDay, formatDayLabel, minutesToClock } from "~entities/conference";
import type { Talk } from "~entities/talk/model/types";
import { TalkRow } from "~widgets/schedule/ui/TalkRow";
import type { TimedTalk } from "~widgets/schedule/model/timed";

interface ProgramFeedProps {
  timed: TimedTalk[];
  untimed: Talk[];
  now: number;
  showSection: boolean;
}

/** Talks one after another, gathered by the time they start */
export function ProgramFeed({ timed, untimed, now, showSection }: ProgramFeedProps) {
  const days = [...new Set(timed.map((t) => t.day))];
  const isLive = (t: Talk) => Date.parse(t.startTime!) <= now && now < Date.parse(t.endTime!);

  return (
    <div className="space-y-12">
      {days.map((day) => {
        const talks = timed.filter((t) => t.day === day);
        const starts = [...new Set(talks.map((t) => t.start))];
        return (
          <section key={day} aria-labelledby={`day-${day}`}>
            <h2 id={`day-${day}`} className="font-display font-semibold text-2xl tracking-tight text-brand">
              {formatFullDay(day)}, {formatDayLabel(day).split(", ")[0]}
            </h2>
            <div className="mt-4 space-y-3">
              {starts.map((start) => (
                <div key={start} className="grid sm:grid-cols-[4.5rem_1fr] gap-x-4 gap-y-1.5">
                  <p className="sm:sticky sm:top-24 self-start sm:pt-4 font-display font-semibold text-lg tabular-nums text-brand">
                    {minutesToClock(start)}
                  </p>
                  <div className="bg-white rounded-xl overflow-hidden divide-y divide-brand/12">
                    {talks
                      .filter((t) => t.start === start)
                      .map(({ talk }) => (
                        <TalkRow key={talk.id} talk={talk} isLive={isLive(talk)} showSection={showSection} />
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {untimed.length > 0 && (
        <section aria-labelledby="day-later">
          <h2 id="day-later" className="font-display font-semibold text-2xl tracking-tight text-brand">
            Время уточняется
          </h2>
          <div className="mt-4 bg-white rounded-xl overflow-hidden divide-y divide-brand/12">
            {untimed.map((talk) => (
              <TalkRow key={talk.id} talk={talk} showSection={showSection} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
