import { Link, useViewTransitionState } from "react-router-dom";
import { MapPin, Star, Video } from "lucide-react";
import type { Talk } from "~entities/talk/model/types";
import { ReminderBell } from "~features/talk-reminder";
import { getSectionMeta, pathKeys, sectionInk } from "~shared/lib";
import { roomLabel } from "~shared/lib/roomLabel";

/** One talk in a list: the whole row opens it, the bell works on its own */
export function TalkRow({ talk, isLive, showSection = true }: { talk: Talk; isLive?: boolean; showSection?: boolean }) {
  const href = pathKeys.talk.build(String(talk.id));
  const isOpening = useViewTransitionState(href);
  const minutes =
    talk.startTime && talk.endTime ? Math.round((Date.parse(talk.endTime) - Date.parse(talk.startTime)) / 60000) : 0;

  return (
    <article className="group relative flex items-start gap-3 sm:gap-4 pl-5 pr-2 sm:pr-4 py-4 text-brand transition-colors hover:bg-brand/4">
      <span
        aria-hidden
        className="absolute left-0 inset-y-0 w-1.5 transition-[width] duration-200 group-hover:w-2.5"
        style={{ backgroundColor: sectionInk(talk.section ?? { id: talk.sectionId }) }}
      />
      <div className="min-w-0 flex-1">
        {(isLive || talk.isKeynote) && (
          <p className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-sm font-bold">
            {isLive && (
              <span className="flex items-center gap-1.5 text-red-700">
                <span aria-hidden className="size-2 rounded-full bg-red-600 animate-pulse" />
                Идёт сейчас
              </span>
            )}
            {talk.isKeynote && (
              <span className="flex items-center gap-1.5 text-gold-ink">
                <Star aria-hidden className="size-4 fill-current" />
                Ключевой доклад
              </span>
            )}
          </p>
        )}
        <h3 className="font-display font-semibold text-[1.0625rem] sm:text-lg leading-snug tracking-tight text-pretty">
          <Link
            to={href}
            viewTransition
            className="after:absolute after:inset-0 group-hover:underline underline-offset-4 decoration-2"
            style={isOpening ? { viewTransitionName: "talk-title" } : undefined}
          >
            {talk.title}
          </Link>
        </h3>
        <p className="mt-1 text-brand/85">
          {talk.speakerName}
          {talk.gradeOrGroup && <span className="text-brand/75">, {talk.gradeOrGroup}</span>}
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-brand/80">
          {talk.room?.name && (
            <span className="flex items-center gap-1.5">
              <MapPin aria-hidden className="size-4" />
              {roomLabel(talk.room.name)}
            </span>
          )}
          {talk.format === "online" && (
            <span className="flex items-center gap-1.5">
              <Video aria-hidden className="size-4" />
              Онлайн
            </span>
          )}
          {minutes > 0 && <span>{minutes} мин</span>}
          {showSection && talk.section?.title && (
            <span className="font-semibold" style={{ color: sectionInk(talk.section) }}>
              {getSectionMeta(talk.section.title).shortTitle}
            </span>
          )}
        </p>
      </div>
      <div className="relative">
        <ReminderBell talk={talk} />
      </div>
    </article>
  );
}
