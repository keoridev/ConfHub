import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CircleHelp, FileText, Inbox, Search, Star, Video } from "lucide-react";
import { useScheduleSettingsQuery } from "~entities/conference";
import { useCurrentUserQuery, useJuryQueueQuery, useSectionsQuery } from "~entities/talk/api/queries";
import { coAuthorLabels } from "~entities/talk/lib/coAuthors";
import type { Talk } from "~entities/talk/model/types";
import { getSectionMeta, sectionInk } from "~shared/lib";
import { formatBishkekDate } from "~shared/lib/bishkekTime";
import { STATUSES, type Decision, type TalkStatus } from "./model/types";
import { DecisionPanel } from "./ui/DecisionPanel";
import { JuryGuide } from "./ui/JuryGuide";
import { TalkDossier } from "./ui/TalkDossier";

const GUIDE_KEY = "confhub-jury-guide-seen";
const SECTION_KEY = "confhub-jury-section";

const remembered = (key: string) => {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage unavailable (private mode): just don't remember
  }
};

const sectionOf = (t: Talk) => String(t.sectionId ?? t.section?.id ?? "");
const isWide = () => window.matchMedia("(min-width: 64rem)").matches;

/** Queue on the left, the open talk on the right; on a phone they are two screens */
export function JuryPage() {
  const { data: user } = useCurrentUserQuery();
  const { settings } = useScheduleSettingsQuery();
  const { data: sections = [] } = useSectionsQuery();
  const [params, setParams] = useSearchParams();
  const [sectionId, setSectionId] = useState(() => remembered(SECTION_KEY));
  const [search, setSearch] = useState("");
  const [decision, setDecision] = useState<Decision | null>(null);
  // The guide opens by itself on the first visit
  const [isGuideOpen, setIsGuideOpen] = useState(() => !remembered(GUIDE_KEY));

  const status = STATUSES.find((s) => s.id === params.get("status"))?.id ?? "pending_review";
  const queues = {
    pending_review: useJuryQueueQuery(1, "pending_review"),
    needs_revision: useJuryQueueQuery(1, "needs_revision"),
    approved: useJuryQueueQuery(1, "approved"),
    rejected: useJuryQueueQuery(1, "rejected"),
  };
  // A section removed since the last visit must not hide everything
  const section = sections.length === 0 || sections.some((s) => String(s.id) === sectionId) ? sectionId : "";
  const inSection = (s: TalkStatus) => (queues[s].data ?? []).filter((t) => !section || sectionOf(t) === section);

  const queue = queues[status];
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (queue.data ?? [])
      .filter((t) => !section || sectionOf(t) === section)
      .filter(
        (t) =>
          !q ||
          [t.title, t.speakerName, t.supervisor, t.gradeOrGroup, t.university, ...coAuthorLabels(t.coAuthors)].some((x) =>
            x?.toLowerCase().includes(q)
          )
      )
      .sort((a, b) =>
        status === "approved"
          ? (a.startTime ?? "").localeCompare(b.startTime ?? "")
          : a.createdAt.localeCompare(b.createdAt)
      );
  }, [queue.data, section, search, status]);

  const openId = Number(params.get("talk")) || null;
  const chosen = list.find((t) => t.id === openId);
  const talk = chosen ?? list[0];

  const go = (next: { status?: TalkStatus; talk?: number }) => {
    const p = new URLSearchParams();
    const s = next.status ?? status;
    if (s !== "pending_review") p.set("status", s);
    if (next.talk) p.set("talk", String(next.talk));
    setParams(p, { preventScrollReset: Boolean(next.talk) && isWide() });
    if (next.talk && !isWide()) window.scrollTo(0, 0);
  };

  /** The decided talk leaves this list, so the next one takes its place */
  const goNext = () => {
    setDecision(null);
    if (!talk) return;
    const i = list.findIndex((t) => t.id === talk.id);
    const next = list[i + 1] ?? list[i - 1];
    go({ talk: isWide() ? next?.id : undefined });
  };

  const closeGuide = () => {
    remember(GUIDE_KEY, "1");
    setIsGuideOpen(false);
  };

  return (
    <div
      className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-10 text-brand ${
        user?.role === "admin" ? "max-md:[--tabbar:calc(4rem+env(safe-area-inset-bottom))]" : ""
      }`}
    >
      <div className={chosen ? "max-lg:hidden" : ""}>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h1 className="font-display font-semibold text-3xl sm:text-4xl tracking-[-0.03em]">Проверка заявок</h1>
          <button type="button" onClick={() => setIsGuideOpen(true)} className="btn-line">
            <CircleHelp aria-hidden className="size-5" />
            Как проверять
          </button>
        </div>

        <div role="group" aria-label="Состояние заявок" className="mt-6 flex gap-2 overflow-x-auto py-1 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none]">
          {STATUSES.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === status}
              onClick={() => go({ status: s.id })}
              className={`shrink-0 h-11 px-4 rounded-full font-semibold whitespace-nowrap flex items-center gap-2 cursor-pointer transition-colors ${
                s.id === status ? "bg-brand text-white" : "bg-white hover:bg-brand/10"
              }`}
            >
              {s.label}
              <span
                className={`tabular-nums text-sm px-2 rounded-full ${
                  s.id === "pending_review" && inSection(s.id).length > 0 ? "bg-gold text-brand-deep" : "opacity-85"
                }`}
              >
                {inSection(s.id).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid lg:grid-cols-[23rem_1fr] gap-6 items-start">
        <div className={`min-w-0 lg:sticky lg:top-20 ${chosen ? "max-lg:hidden" : ""}`}>
          <div className="space-y-2">
            <select
              aria-label="Секция"
              value={section}
              onChange={(e) => {
                setSectionId(e.target.value);
                remember(SECTION_KEY, e.target.value);
              }}
              className="field font-semibold cursor-pointer"
            >
              <option value="">Все секции</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            <label className="relative block">
              <span className="sr-only">Поиск заявок</span>
              <Search aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-brand/70 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Тема, автор или группа"
                className="field pl-12!"
              />
            </label>
          </div>

          {queue.isLoading ? (
            <div role="status" aria-label="Загрузка заявок" className="mt-4 h-96 rounded-2xl bg-white animate-pulse" />
          ) : (
            list.length > 0 && (
              <ul className="mt-4 bg-white rounded-2xl overflow-y-auto divide-y divide-brand/12 lg:max-h-[calc(100vh-14.5rem)]">
                {list.map((t) => (
                  <li key={t.id}>
                    <QueueRow talk={t} isOpen={t.id === talk?.id} onOpen={() => go({ talk: t.id })} />
                  </li>
                ))}
              </ul>
            )
          )}
        </div>

        <div className={`min-w-0 ${chosen ? "" : list.length > 0 ? "max-lg:hidden" : ""}`}>
          {talk ? (
            <TalkDossier key={talk.id} talk={talk} onDecide={setDecision} onBack={() => go({})} onDeleted={goNext} />
          ) : (
            !queue.isLoading && (
              <div className="bg-white rounded-2xl p-8 sm:p-14">
                <Inbox aria-hidden className="size-10" strokeWidth={1.5} />
                <h2 className="mt-4 font-display font-semibold text-2xl tracking-tight">
                  {queue.isError ? "Заявки не загрузились" : search ? "Ничего не нашлось" : "Здесь пусто"}
                </h2>
                <p className="mt-2 text-brand/85 max-w-md">
                  {queue.isError
                    ? "Проверьте связь и обновите страницу."
                    : search
                    ? "Попробуйте другое слово или посмотрите в других состояниях."
                    : STATUSES.find((s) => s.id === status)!.empty}
                  {!queue.isError && section && " Выбрана одна секция: в других заявки могут быть."}
                </p>
              </div>
            )
          )}
        </div>
      </div>

      {talk && decision && (
        <DecisionPanel talk={talk} decision={decision} onClose={() => setDecision(null)} onDone={goNext} />
      )}
      <JuryGuide isOpen={isGuideOpen} onClose={closeGuide} schedule={settings} />
    </div>
  );
}

function QueueRow({ talk, isOpen, onOpen }: { talk: Talk; isOpen: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={isOpen}
      className={`relative w-full text-left pl-5 pr-4 py-3.5 cursor-pointer transition-colors ${
        isOpen ? "lg:bg-brand/10" : "hover:bg-brand/5"
      }`}
    >
      <span
        aria-hidden
        className="absolute left-0 inset-y-0 w-1.5"
        style={{ backgroundColor: sectionInk(talk.section ?? { id: talk.sectionId }) }}
      />
      <span className="block font-semibold leading-snug line-clamp-2">{talk.title}</span>
      <span className="block mt-1 text-sm text-brand/85 truncate">{talk.speakerName}</span>
      <span className="mt-1 flex items-center gap-3 text-sm text-brand/75">
        <span className="truncate flex-1">{getSectionMeta(talk.section?.title ?? "").shortTitle}</span>
        {talk.isKeynote && <Star aria-label="Ключевой доклад" className="size-4 fill-current text-gold-strong" />}
        {talk.format === "online" && <Video aria-label="Онлайн" className="size-4" />}
        {talk.document && <FileText aria-label="Есть файл" className="size-4" />}
        <span className="whitespace-nowrap">{formatBishkekDate(talk.createdAt)}</span>
      </span>
    </button>
  );
}

export const juryPageRoute = { element: <JuryPage /> };
