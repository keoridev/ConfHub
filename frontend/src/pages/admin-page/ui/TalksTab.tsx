import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FileText, Printer, Search, Star, Video } from "lucide-react";
import { formatDayLabel, toLocalDayMinutes } from "~entities/conference";
import { fmtTime } from "~entities/talk";
import { coAuthorLabels } from "~entities/talk/lib/coAuthors";
import type { Section, Talk } from "~entities/talk/model/types";
import { PrintProgramModal } from "~features/print-program";
import { getSectionMeta, sectionInk } from "~shared/lib";
import { roomLabel } from "~shared/lib/roomLabel";
import { STATUSES, sectionIdOf, statusOf } from "../model/types";
import { TabHeader } from "./parts";
import { TalkWindow } from "./TalkWindow";

const PAGE = 30;

const EXTRAS: { id: string; label: string; test: (t: Talk) => boolean }[] = [
  { id: "keynote", label: "Только ключевые", test: (t) => Boolean(t.isKeynote) },
  { id: "file", label: "С файлом работы", test: (t) => Boolean(t.document) },
  { id: "nofile", label: "Без файла работы", test: (t) => !t.document },
  { id: "online", label: "Онлайн-доклады", test: (t) => t.format === "online" },
];

export function TalksTab({ talks, sections, isLoading }: { talks: Talk[]; sections: Section[]; isLoading: boolean }) {
  const [params, setParams] = useSearchParams();
  const [shown, setShown] = useState(PAGE);
  const [openId, setOpenId] = useState<number | null>(null);
  const [isPrintOpen, setIsPrintOpen] = useState(false);

  const get = (name: string) => params.get(name) ?? "";
  const set = (name: string, value: string) => {
    setShown(PAGE);
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true, preventScrollReset: true }
    );
  };
  const status = get("status");
  const section = get("section");
  const extra = get("extra");
  const q = get("q").trim().toLowerCase();

  const found = useMemo(() => {
    const test = EXTRAS.find((e) => e.id === extra)?.test;
    return talks
      .filter((t) => !section || String(sectionIdOf(t)) === section)
      .filter((t) => !test || test(t))
      .filter(
        (t) =>
          !q ||
          [t.title, t.speakerName, t.supervisor, t.gradeOrGroup, t.university, t.authorEmail, ...coAuthorLabels(t.coAuthors)].some(
            (x) => x?.toLowerCase().includes(q)
          )
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [talks, section, extra, q]);
  const list = status ? found.filter((t) => t.status === status) : found;
  const open = talks.find((t) => t.id === openId);

  return (
    <>
      <TabHeader title="Доклады" text="Все заявки конференции. Нажмите на доклад, чтобы прочитать его, сделать ключевым или удалить.">
        <button type="button" onClick={() => setIsPrintOpen(true)} className="btn-line">
          <Printer aria-hidden className="size-5" />
          Напечатать программу
        </button>
      </TabHeader>

      <div className="space-y-3">
        <div className="grid sm:grid-cols-[1fr_auto] lg:grid-cols-[1fr_16rem_13rem] gap-3">
          <label className="relative block sm:col-span-2 lg:col-span-1">
            <span className="sr-only">Поиск докладов</span>
            <Search aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-brand/70 pointer-events-none" />
            <input
              type="search"
              value={get("q")}
              onChange={(e) => set("q", e.target.value)}
              placeholder="Тема, автор, руководитель, почта"
              className="field pl-12!"
            />
          </label>
          <select aria-label="Секция" value={section} onChange={(e) => set("section", e.target.value)} className="field cursor-pointer">
            <option value="">Все секции</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <select aria-label="Дополнительный отбор" value={extra} onChange={(e) => set("extra", e.target.value)} className="field cursor-pointer">
            <option value="">Любые доклады</option>
            {EXTRAS.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </select>
        </div>

        <div role="group" aria-label="Состояние" className="flex gap-2 overflow-x-auto py-1 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none]">
          {[{ id: "", many: "Все" }, ...STATUSES].map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={status === s.id}
              onClick={() => set("status", s.id)}
              className={`shrink-0 h-11 px-4 rounded-full font-semibold whitespace-nowrap flex items-center gap-2 cursor-pointer transition-colors ${
                status === s.id ? "bg-brand text-white" : "bg-white hover:bg-brand/10"
              }`}
            >
              {s.many}
              <span className="text-sm tabular-nums opacity-85">
                {s.id ? found.filter((t) => t.status === s.id).length : found.length}
              </span>
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div role="status" aria-label="Загрузка докладов" className="h-96 rounded-2xl bg-white animate-pulse" />
      ) : list.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 sm:p-12">
          <h2 className="font-display font-semibold text-2xl tracking-tight">
            {talks.length === 0 ? "Докладов пока нет" : "Ничего не нашлось"}
          </h2>
          <p className="mt-2 text-brand/85">
            {talks.length === 0
              ? "Они появятся здесь, как только участники отправят заявки."
              : "Измените поиск или уберите отбор по секции и состоянию."}
          </p>
        </div>
      ) : (
        <div>
          <ul className="bg-white rounded-2xl overflow-hidden divide-y divide-brand/12">
            {list.slice(0, shown).map((t) => (
              <li key={t.id}>
                <Row talk={t} onOpen={() => setOpenId(t.id)} />
              </li>
            ))}
          </ul>
          {list.length > shown && (
            <button type="button" onClick={() => setShown(shown + PAGE)} className="btn-line mt-4 w-full">
              Показать ещё {Math.min(PAGE, list.length - shown)} из {list.length - shown}
            </button>
          )}
        </div>
      )}

      {open && <TalkWindow talk={open} onClose={() => setOpenId(null)} />}
      <PrintProgramModal isOpen={isPrintOpen} onClose={() => setIsPrintOpen(false)} talks={talks} sections={sections} />
    </>
  );
}

function Row({ talk, onOpen }: { talk: Talk; onOpen: () => void }) {
  const status = statusOf(talk.status);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative w-full text-left pl-6 pr-4 sm:pr-6 py-3.5 grid md:grid-cols-[1fr_10rem_11rem] gap-x-6 gap-y-1.5 items-center cursor-pointer transition-colors hover:bg-brand/4"
    >
      <span
        aria-hidden
        className="absolute left-0 inset-y-0 w-1.5 transition-[width] duration-200 group-hover:w-2.5"
        style={{ backgroundColor: sectionInk(talk.section ?? { id: talk.sectionId }) }}
      />
      <span className="min-w-0">
        <span className="block font-semibold leading-snug text-pretty">
          {talk.isKeynote && <Star aria-label="Ключевой" className="inline size-4 mr-1.5 -mt-1 fill-current text-gold-strong" />}
          {talk.title}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-brand/80">
          <span>{[talk.speakerName, talk.gradeOrGroup].filter(Boolean).join(", ")}</span>
          <span>{getSectionMeta(talk.section?.title ?? "").shortTitle}</span>
          {talk.document && <FileText aria-label="Есть файл" className="size-4" />}
          {talk.format === "online" && <Video aria-label="Онлайн" className="size-4" />}
        </span>
      </span>
      <span className={`flex items-center gap-2 font-semibold text-sm ${status.ink}`}>
        <span aria-hidden className={`size-2.5 rounded-full shrink-0 ${status.dot}`} />
        {status.one}
      </span>
      <span className="text-sm text-brand/85">
        {talk.startTime ? (
          <>
            <span className="font-semibold text-brand md:block">
              {formatDayLabel(toLocalDayMinutes(talk.startTime).day)}, {fmtTime(talk.startTime)}
            </span>
            <span className="max-md:ml-2">{talk.room && roomLabel(talk.room.name)}</span>
          </>
        ) : (
          talk.status === "approved" && "Время не назначено"
        )}
      </span>
    </button>
  );
}
