import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatPeriod, openingTime, periodPhase, useSubmissions, type ConferencePage } from "~entities/conference";
import { fmtTime } from "~entities/talk";
import type { Talk } from "~entities/talk/model/types";
import { getSectionMeta, pathKeys, plural, sectionGlow, talksCount, useNow } from "~shared/lib";
import { Rosette, type RosetteBand } from "./Rosette";

interface CoverProps {
  page: ConferencePage;
  bands: RosetteBand[];
  talks: Talk[];
}

/** First screen: what the conference is, when, where, and the one thing to do next */
export function Cover({ page, bands, talks }: CoverProps) {
  const navigate = useNavigate();
  const submissions = useSubmissions();
  const [activeId, setActiveId] = useState<number | null>(null);
  const active = bands.find((b) => b.id === activeId);
  const phase = periodPhase(page.startsOn, page.endsOn);

  return (
    <section className="relative overflow-hidden bg-brand-deep text-white">
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 lg:pt-20 pb-8 sm:pb-10">
        {/* The sign leaves the page on the right, like a pattern cut by the edge of a diploma */}
        <Rosette
          seed={page.name}
          bands={bands}
          activeId={activeId}
          onActiveChange={setActiveId}
          onSelect={(id) => navigate(`${pathKeys.program}?section=${id}`)}
          className="absolute touch-pan-y aspect-square rounded-full w-[34rem] -right-60 -top-40 opacity-60 sm:w-[44rem] sm:-right-72 sm:-top-28 sm:opacity-80 lg:w-[50rem] lg:-right-44 lg:-top-24 lg:opacity-100"
        />

        <div className="relative pointer-events-none max-w-[44rem]">
          <p className="cover-line text-base sm:text-lg text-white/85 max-w-md text-pretty">{page.kind}</p>
          <h1
            className="cover-line mt-4 font-display font-semibold tracking-[-0.03em] leading-[1.04] text-[clamp(2.1rem,5.6vw,4.4rem)] text-balance break-words [text-shadow:0_0_40px_var(--brand-deep)]"
            style={{ animationDelay: "120ms" }}
          >
            {page.name}
          </h1>
          <p
            className="cover-line mt-6 text-base sm:text-lg leading-relaxed text-white/90 max-w-xl text-pretty [text-shadow:0_0_24px_var(--brand-deep)]"
            style={{ animationDelay: "240ms" }}
          >
            {page.description}
          </p>
          <div
            className="cover-line mt-8 flex flex-col sm:flex-row gap-3 pointer-events-auto w-fit max-w-full"
            style={{ animationDelay: "360ms" }}
          >
            {submissions.isOpen && (
              <Link to={pathKeys.submission} viewTransition className="btn-gold">
                Подать заявку на доклад
              </Link>
            )}
            <Link to={pathKeys.program} viewTransition className={submissions.isOpen ? "btn-on-dark" : "btn-gold"}>
              {phase === "after" ? "Смотреть доклады" : "Открыть программу"}
            </Link>
          </div>
        </div>

        {/* Names the band under the pointer */}
        <p
          aria-hidden
          className={`hidden lg:block absolute right-8 bottom-32 w-72 text-right pointer-events-none transition-opacity duration-200 [text-shadow:0_0_20px_var(--brand-deep),0_0_8px_var(--brand-deep)] ${
            active ? "opacity-100" : "opacity-0"
          }`}
        >
          {active && (
            <>
              <span className="block font-display font-semibold text-lg leading-snug" style={{ color: sectionGlow(active) }}>
                {getSectionMeta(active.title).shortTitle}
              </span>
              <span className="block text-sm text-white/90 mt-1">
                {active.talks > 0 ? `${talksCount(active.talks)}, нажмите, чтобы открыть` : "Докладов пока нет"}
              </span>
            </>
          )}
        </p>

        <dl
          className="cover-line relative mt-12 sm:mt-16 lg:mt-24 grid sm:grid-cols-3 gap-x-10 gap-y-5 pointer-events-none"
          style={{ animationDelay: "480ms" }}
        >
          <Fact label="Когда">{formatPeriod(page.startsOn, page.endsOn)}</Fact>
          <Fact label="Где">{[page.city, page.venue].filter(Boolean).join(", ")}</Fact>
          <NowFact page={page} talks={talks} />
        </dl>
      </div>
    </section>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-white/25 pt-3 min-w-0 [text-shadow:0_0_12px_var(--brand-deep),0_0_4px_var(--brand-deep)]">
      <dt className="text-sm text-white/75">{label}</dt>
      <dd className="mt-1 font-display font-medium text-lg sm:text-xl leading-snug">{children}</dd>
    </div>
  );
}

/** Before: time left. During: the talk on now. After: what remains here. */
function NowFact({ page, talks }: { page: ConferencePage; talks: Talk[] }) {
  const now = useNow(1000);
  const opening = openingTime(page);

  if (now < opening) {
    const seconds = Math.floor((opening - now) / 1000);
    const days = Math.floor(seconds / 86400);
    const clock = [Math.floor((seconds % 86400) / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    return (
      <Fact label="До открытия">
        <span className="tabular-nums" role="timer" aria-live="off">
          {days > 0 && `${plural(days, "день", "дня", "дней")} `}
          {clock}
        </span>
      </Fact>
    );
  }

  if (periodPhase(page.startsOn, page.endsOn, now) === "after") {
    return (
      <Fact label="Конференция завершена">
        {talks.length > 0 ? `${talksCount(talks.length)} в каталоге` : "Спасибо всем участникам"}
      </Fact>
    );
  }

  const live = talks.find((t) => t.startTime && t.endTime && Date.parse(t.startTime) <= now && now < Date.parse(t.endTime));
  const next = talks
    .filter((t) => t.startTime && Date.parse(t.startTime) > now)
    .sort((a, b) => Date.parse(a.startTime!) - Date.parse(b.startTime!))[0];
  const talk = live ?? next;
  if (!talk) return <Fact label="Сейчас">Идёт конференция</Fact>;
  return (
    <Fact label={live ? "Идёт сейчас" : `Следующий доклад в ${fmtTime(talk.startTime)}`}>
      <Link
        to={pathKeys.talk.build(String(talk.id))}
        viewTransition
        className="pointer-events-auto line-clamp-2 underline decoration-gold decoration-2 underline-offset-4"
      >
        {talk.title}
      </Link>
    </Fact>
  );
}
