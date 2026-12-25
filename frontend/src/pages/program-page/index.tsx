import { BellRing, Columns3, List, Search, X } from "lucide-react";
import { formatDayLabel, formatPeriod, useConferencePage } from "~entities/conference";
import { useSectionsQuery, useTalksQuery } from "~entities/talk/api/queries";
import { useRemindersQuery } from "~features/talk-reminder";
import { getSectionMeta, sectionInk, talksCount, useNow } from "~shared/lib";
import { roomLabel } from "~shared/lib/roomLabel";
import { useMemo } from "react";
import { useProgram } from "./model/useProgram";
import { ProgramFeed } from "./ui/ProgramFeed";
import { ProgramGrid } from "~widgets/schedule/ui/ProgramGrid";

export function ProgramPage() {
  const { page } = useConferencePage();
  const { data: talks = [], isLoading, isError, refetch } = useTalksQuery();
  const { data: sections = [] } = useSectionsQuery();
  const reminders = useRemindersQuery();
  const now = useNow(30_000);
  const p = useProgram(talks, reminders);

  const rooms = useMemo(
    () =>
      ([...new Set(talks.map((t) => t.room?.name).filter(Boolean))] as string[]).sort((a, b) =>
        a.localeCompare(b, "ru", { numeric: true })
      ),
    [talks]
  );
  const shownSections = sections.filter((s) => p.sectionCounts.has(String(s.id)) || p.section === String(s.id));
  const chosenSection = sections.find((s) => String(s.id) === p.section);
  const found = p.timed.length + p.untimed.length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16">
      <h1 className="font-display font-semibold text-4xl sm:text-5xl tracking-[-0.03em] text-brand">Программа</h1>
      <p className="mt-3 text-brand/85 sm:text-lg">
        {formatPeriod(page.startsOn, page.endsOn)}, {page.city}. Время бишкекское.
      </p>

      {/* Search and days: what people change most often */}
      <div className="mt-7 flex flex-col lg:flex-row gap-3">
        <label className="relative flex-1">
          <span className="sr-only">Поиск докладов</span>
          <Search aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-brand/70 pointer-events-none" />
          <input
            type="search"
            value={p.q}
            onChange={(e) => p.set("q", e.target.value)}
            placeholder="Тема, автор, вуз или ключевое слово"
            className="w-full h-12 pl-12 pr-4 rounded-xl bg-white border-[1.5px] border-brand/25 text-brand placeholder:text-brand/65 focus:outline-none focus:border-brand focus:ring-4 focus:ring-brand/12"
          />
        </label>
        <div className="flex gap-3">
          {rooms.length > 1 && (
            <select
              aria-label="Аудитория"
              value={p.room}
              onChange={(e) => p.set("room", e.target.value)}
              className="flex-1 lg:w-48 min-w-0 h-12 px-3 rounded-xl bg-white border-[1.5px] border-brand/25 text-brand font-medium cursor-pointer"
            >
              <option value="">Все аудитории</option>
              {rooms.map((r) => (
                <option key={r} value={r}>
                  {roomLabel(r)}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            aria-pressed={p.mine}
            onClick={() => p.set("mine", p.mine ? "" : "1")}
            className={`h-12 px-4 rounded-xl border-[1.5px] font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              p.mine ? "bg-gold border-gold text-brand-deep" : "bg-white border-brand/25 text-brand hover:border-brand"
            }`}
          >
            <BellRing aria-hidden className="size-5" />
            <span className="whitespace-nowrap">
              Мои<span className="hidden sm:inline"> доклады</span>
              {reminders.size > 0 && ` (${reminders.size})`}
            </span>
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-4">
        <div role="group" aria-label="День" className="flex gap-2 overflow-x-auto py-1 -my-1 [scrollbar-width:none]">
          {(p.days.length > 1 || p.day) &&
            [{ date: "", count: 0 }, ...p.days].map(({ date, count }) => (
              <button
                key={date}
                type="button"
                aria-pressed={p.day === date}
                onClick={() => p.set("day", date)}
                className={`shrink-0 h-11 px-4 rounded-full font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  p.day === date ? "bg-brand text-white" : "bg-white text-brand hover:bg-brand/10"
                }`}
              >
                {date ? formatDayLabel(date) : "Все дни"}
                {date && <span className="ml-2 font-normal opacity-85">{count}</span>}
              </button>
            ))}
        </div>
        <div role="group" aria-label="Вид" className="hidden lg:flex shrink-0 rounded-full bg-white p-1">
          {(
            [
              { id: "feed", label: "Лента", icon: List },
              { id: "grid", label: "По залам", icon: Columns3 },
            ] as const
          ).map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={p.view === v.id}
              onClick={() => p.set("view", v.id === "grid" ? "grid" : "")}
              className={`h-9 px-4 rounded-full font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                p.view === v.id ? "bg-brand text-white" : "text-brand hover:bg-brand/10"
              }`}
            >
              <v.icon aria-hidden className="size-4" />
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid lg:grid-cols-[17rem_1fr] gap-x-10 gap-y-6">
        {/* Sections: a column on a computer, a swipeable row on a phone */}
        <nav aria-label="Секции" className="min-w-0 lg:sticky lg:top-20 self-start lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          <ul className="flex lg:flex-col gap-2 lg:gap-0.5 overflow-x-auto lg:overflow-visible -mx-4 px-4 lg:m-0 lg:p-1 [scrollbar-width:none]">
            <SectionButton isOn={!p.section} onClick={() => p.set("section", "")} label="Все секции" count={p.total} />
            {shownSections.map((s) => (
              <SectionButton
                key={s.id}
                isOn={p.section === String(s.id)}
                onClick={() => p.set("section", String(s.id))}
                label={getSectionMeta(s.title).shortTitle}
                title={s.title}
                count={p.sectionCounts.get(String(s.id)) ?? 0}
                ink={sectionInk(s)}
              />
            ))}
          </ul>
        </nav>

        <div className="min-w-0">
          {chosenSection && (
            <div className="mb-8 text-brand">
              <h2 className="font-display font-semibold text-2xl tracking-tight text-pretty max-w-2xl">{chosenSection.title}</h2>
              {chosenSection.supervisor && <p className="mt-1 text-brand/80">Ответственный: {chosenSection.supervisor}</p>}
            </div>
          )}
          <div className="flex items-center gap-4 mb-5 empty:mb-0 text-brand" aria-live="polite">
            {p.isFiltered && !isLoading && found > 0 && (
              <>
                <span>Найдено: {talksCount(found)}</span>
                <button type="button" onClick={p.reset} className="font-semibold underline underline-offset-4 cursor-pointer flex items-center gap-1">
                  <X aria-hidden className="size-4" />
                  Сбросить
                </button>
              </>
            )}
          </div>

          {isLoading ? (
            <div role="status" aria-label="Загрузка программы" className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-32 rounded-xl bg-white animate-pulse" />
              ))}
            </div>
          ) : isError ? (
            <Empty title="Программа не загрузилась" text="Проверьте связь и попробуйте ещё раз.">
              <button type="button" className="btn-brand" onClick={() => refetch()}>
                Загрузить снова
              </button>
            </Empty>
          ) : found === 0 ? (
            p.mine && reminders.size === 0 ? (
              <Empty title="Напоминаний пока нет" text="Нажмите на колокольчик у доклада: он появится здесь, а мы напомним о начале.">
                <button type="button" className="btn-brand" onClick={p.reset}>
                  Показать все доклады
                </button>
              </Empty>
            ) : p.isFiltered ? (
              <Empty title="Ничего не нашлось" text="Попробуйте другое слово или уберите часть фильтров.">
                <button type="button" className="btn-brand" onClick={p.reset}>
                  Сбросить фильтры
                </button>
              </Empty>
            ) : (
              <Empty title="Докладов пока нет" text="Они появятся здесь, как только жюри одобрит первые заявки." />
            )
          ) : (
            <>
              {p.view === "grid" && (
                <div className="hidden lg:block mb-12 empty:hidden">
                  <ProgramGrid timed={p.timed} />
                </div>
              )}
              <div className={p.view === "grid" ? "lg:hidden" : ""}>
                <ProgramFeed timed={p.timed} untimed={p.untimed} now={now} showSection={!p.section} />
              </div>
              {p.view === "grid" && p.untimed.length > 0 && (
                <div className="hidden lg:block">
                  <ProgramFeed timed={[]} untimed={p.untimed} now={now} showSection={!p.section} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface SectionButtonProps {
  isOn: boolean;
  onClick: () => void;
  label: string;
  title?: string;
  count: number;
  ink?: string;
}

function SectionButton({ isOn, onClick, label, title, count, ink }: SectionButtonProps) {
  return (
    <li className="shrink-0">
      <button
        type="button"
        aria-pressed={isOn}
        onClick={onClick}
        title={title}
        className={`w-full min-h-11 px-3.5 py-2 rounded-full lg:rounded-lg text-left flex items-center gap-3 cursor-pointer transition-colors ${
          isOn ? "bg-brand text-white font-semibold" : "max-lg:bg-white text-brand hover:bg-brand/10"
        }`}
      >
        {ink && (
          <span
            aria-hidden
            className={`size-3 rounded-full shrink-0 ${isOn ? "ring-2 ring-white" : ""}`}
            style={{ backgroundColor: ink }}
          />
        )}
        <span className="flex-1 leading-snug max-lg:whitespace-nowrap">{label}</span>
        <span className="tabular-nums text-sm opacity-85">{count}</span>
      </button>
    </li>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl p-8 sm:p-12 text-brand">
      <h2 className="font-display font-semibold text-2xl tracking-tight">{title}</h2>
      <p className="mt-2 mb-6 last:mb-0 text-brand/85 max-w-md">{text}</p>
      {children}
    </div>
  );
}

export const programPageRoute = { element: <ProgramPage /> };
