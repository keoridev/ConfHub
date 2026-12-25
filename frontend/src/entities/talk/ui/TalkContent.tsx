import { useState, type ReactNode } from "react";
import { Download, FileText, Star, Video } from "lucide-react";
import { formatDayLabel, toLocalDayMinutes } from "~entities/conference";
import { roomLabel } from "~shared/lib/roomLabel";
import { useAIResultQuery } from "../api/queries";
import { coAuthorLabels } from "../lib/coAuthors";
import { downloadDocument } from "../lib/downloadDocument";
import { fmtTime } from "../lib/isLive";
import type { Talk } from "../model/types";
import { AiReport, type AiReportData } from "./AiReport";

/** Everything the author sent, as the jury and the admins read it */
export function TalkContent({ talk }: { talk: Talk }) {
  const { data: ai, isLoading: isAiLoading } = useAIResultQuery(talk.id) as {
    data: { result: AiReportData } | undefined;
    isLoading: boolean;
  };
  const [isDownloading, setIsDownloading] = useState(false);
  const result = ai?.result;

  const facts: [string, ReactNode][] = [
    ["Автор", [talk.speakerName, talk.gradeOrGroup].filter(Boolean).join(", ")],
    ["Руководитель", talk.supervisor || "не указан"],
    ["Вуз", talk.university],
    ["Соавторы", talk.coAuthors?.length ? coAuthorLabels(talk.coAuthors).join(", ") : null],
    ["Почта", talk.authorEmail && <a className="underline underline-offset-4" href={`mailto:${talk.authorEmail}`}>{talk.authorEmail}</a>],
    ["Ключевые слова", talk.keywords?.join(", ")],
  ];

  return (
    <div className="mt-3">
      <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-brand/85">
        {talk.format === "online" && (
          <span className="flex items-center gap-1.5 font-semibold">
            <Video aria-hidden className="size-4" />
            Онлайн-доклад
          </span>
        )}
        {talk.isKeynote && (
          <span className="flex items-center gap-1.5 font-semibold text-gold-ink">
            <Star aria-hidden className="size-4 fill-current" />
            Ключевой доклад
          </span>
        )}
        {talk.status === "approved" && talk.startTime && talk.endTime && (
          <span className="font-semibold">
            {formatDayLabel(toLocalDayMinutes(talk.startTime).day)}, {fmtTime(talk.startTime)}–{fmtTime(talk.endTime)}
            {talk.room && `, ${roomLabel(talk.room.name)}`}
          </span>
        )}
      </p>

      {talk.juryComment && (
        <div className="mt-5 rounded-xl bg-amber-50 text-amber-950 p-4">
          <p className="font-bold">{talk.status === "pending_review" ? "Прошлый комментарий жюри" : "Комментарий жюри"}</p>
          <p className="mt-1 leading-relaxed whitespace-pre-wrap">{talk.juryComment}</p>
        </div>
      )}

      {talk.document ? (
        <button
          type="button"
          disabled={isDownloading}
          onClick={async () => {
            setIsDownloading(true);
            await downloadDocument(talk);
            setIsDownloading(false);
          }}
          className="mt-6 w-full p-4 rounded-xl bg-brand/6 hover:bg-brand/12 flex items-center gap-4 text-left cursor-pointer transition-colors"
        >
          <FileText aria-hidden className="size-8 shrink-0" strokeWidth={1.5} />
          <span className="min-w-0 flex-1">
            <span className="block font-bold break-words">{talk.document.originalName}</span>
            <span className="block text-sm text-brand/80">
              {isDownloading ? "Скачиваем…" : `Скачать работу, ${(talk.document.sizeBytes / 1024 / 1024).toFixed(1).replace(".", ",")} МБ`}
            </span>
          </span>
          <Download aria-hidden className="size-6 shrink-0" />
        </button>
      ) : (
        <p className="mt-6 p-4 rounded-xl bg-amber-50 text-amber-950">Автор не приложил файл работы, есть только аннотация.</p>
      )}

      <h3 className="mt-8 font-bold text-lg">Аннотация</h3>
      <p className="mt-2 leading-relaxed whitespace-pre-wrap break-words max-w-[70ch]">{talk.abstract}</p>

      <dl className="mt-8 divide-y divide-brand/12 border-y border-brand/12">
        {facts
          .filter(([, value]) => value)
          .map(([name, value]) => (
            <div key={name} className="py-2.5 grid sm:grid-cols-[10rem_1fr] gap-x-4">
              <dt className="text-brand/75">{name}</dt>
              <dd className="font-medium break-words">{value}</dd>
            </div>
          ))}
      </dl>

      <h3 className="mt-8 font-bold text-lg">Автоматическая проверка</h3>
      {isAiLoading ? (
        <div className="mt-3 h-24 rounded-xl bg-brand/6 animate-pulse" />
      ) : !result ? (
        <p className="mt-2 text-brand/85">Автор не запускал проверку. Это не ошибка: она необязательна.</p>
      ) : (
        <>
          <p className="mt-1 text-brand/80">Подсказка программы. Она может ошибаться, решение за вами.</p>
          <div className="mt-4">
            <AiReport report={result} />
          </div>
        </>
      )}
    </div>
  );
}
