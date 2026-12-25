import { Link } from "react-router-dom";
import { AlertTriangle, CalendarCheck, FileText, Hourglass, Pencil, Trash2, X } from "lucide-react";
import { formatDayLabel, toLocalDayMinutes } from "~entities/conference";
import { coAuthorLabels, fmtTime } from "~entities/talk";
import type { Talk } from "~entities/talk/model/types";
import { AiReport } from "~entities/talk/ui/AiReport";
import { ReminderPanel } from "~features/talk-reminder";
import { pathKeys, sectionInk } from "~shared/lib";
import { roomLabel } from "~shared/lib/roomLabel";

const VIEW = {
  pending_review: {
    title: "Заявка у жюри",
    text: "Жюри секции прочитает работу и примет решение. Оно появится на этой странице, загляните через несколько дней. До решения заявку можно менять.",
    icon: Hourglass,
    className: "bg-brand text-white",
  },
  needs_revision: {
    title: "Жюри просит исправить",
    text: "Прочитайте комментарий, поправьте заявку и сохраните. Она сама вернётся к жюри.",
    icon: AlertTriangle,
    className: "bg-amber-200 text-amber-950",
  },
  approved: {
    title: "Доклад в программе",
    text: "Поздравляем! Придите за 10 минут до начала и возьмите презентацию с собой.",
    icon: CalendarCheck,
    className: "bg-emerald-800 text-white",
  },
  rejected: {
    title: "Жюри отклонило заявку",
    text: "Причина в комментарии ниже. Эту заявку изменить уже нельзя.",
    icon: X,
    className: "bg-red-800 text-white",
  },
} as const;

interface TalkStatusProps {
  talk: Talk;
  onEdit: () => void;
  onDelete: () => void;
}

export function TalkStatus({ talk, onEdit, onDelete }: TalkStatusProps) {
  const view = VIEW[talk.status] ?? VIEW.pending_review;
  // The backend accepts changes only until the jury decides
  const canEdit = talk.status === "pending_review" || talk.status === "needs_revision";
  const report = talk.aiResult?.result;

  const facts: [string, string | undefined][] = [
    ["Докладчик", [talk.speakerName, talk.gradeOrGroup].filter(Boolean).join(", ")],
    ["Соавторы", coAuthorLabels(talk.coAuthors).join(", ")],
    ["Руководитель", talk.supervisor],
    ["Учебное заведение", talk.university],
    ["Почта", talk.authorEmail],
    ["Как выступаете", talk.format === "online" ? "онлайн" : "в аудитории"],
    ["Ключевые слова", talk.keywords?.join(", ")],
    ["Файл", talk.document?.originalName ?? "не приложен"],
  ];

  return (
    <div className="space-y-5">
      <section className={`rounded-2xl p-5 sm:p-8 ${view.className}`}>
        <view.icon aria-hidden className="size-9" strokeWidth={1.75} />
        <h2 className="mt-3 font-display font-semibold text-3xl tracking-tight">{view.title}</h2>
        {talk.status === "approved" && talk.startTime && talk.endTime && (
          <p className="mt-3 text-xl font-semibold">
            {formatDayLabel(toLocalDayMinutes(talk.startTime).day)}, {fmtTime(talk.startTime)}–{fmtTime(talk.endTime)}
            {talk.room && `, ${roomLabel(talk.room.name)}`}
          </p>
        )}
        <p className="mt-2 leading-relaxed max-w-2xl">{view.text}</p>
        {talk.juryComment && (
          <div className="mt-5 rounded-xl bg-white text-brand p-4 sm:p-5">
            <p className="font-bold">{talk.status === "pending_review" ? "Прошлый комментарий жюри" : "Комментарий жюри"}</p>
            <p className="mt-1 leading-relaxed whitespace-pre-line">{talk.juryComment}</p>
          </div>
        )}
        {talk.status === "needs_revision" && (
          <button type="button" onClick={onEdit} className="btn-brand mt-5">
            <Pencil aria-hidden className="size-5" />
            Исправить заявку
          </button>
        )}
        {talk.status === "approved" && (
          <Link to={pathKeys.talk.build(String(talk.id))} viewTransition className="btn-gold mt-5">
            Открыть страницу доклада
          </Link>
        )}
      </section>

      <div className={talk.status === "approved" ? "grid lg:grid-cols-[1fr_20rem] gap-5 items-start" : ""}>
        <section className="bg-white rounded-2xl p-5 sm:p-8">
          <p className="font-semibold leading-snug" style={{ color: sectionInk(talk.section ?? { id: talk.sectionId }) }}>
            {talk.section?.title}
          </p>
          <h3 className="mt-2 font-display font-semibold text-2xl tracking-tight leading-tight break-words">{talk.title}</h3>
          <p className="mt-4 leading-relaxed whitespace-pre-line max-w-[70ch]">{talk.abstract}</p>
          <dl className="mt-6 divide-y divide-brand/12 border-y border-brand/12">
            {facts
              .filter(([, value]) => value)
              .map(([name, value]) => (
                <div key={name} className="py-2.5 grid sm:grid-cols-[11rem_1fr] gap-x-4">
                  <dt className="text-brand/80">{name}</dt>
                  <dd className="font-medium break-words flex items-center gap-2">
                    {name === "Файл" && talk.document && <FileText aria-hidden className="size-4 shrink-0" />}
                    <span className="min-w-0 break-words">{value}</span>
                  </dd>
                </div>
              ))}
          </dl>
          {report && (
            <details className="mt-6">
              <summary className="font-bold cursor-pointer underline underline-offset-4">Результат автоматической проверки</summary>
              <div className="mt-4">
                <AiReport report={report} />
              </div>
            </details>
          )}
          <div className="mt-6 flex flex-wrap gap-x-7 gap-y-1">
            {canEdit && (
              <button type="button" onClick={onEdit} className="min-h-11 font-semibold flex items-center gap-2 cursor-pointer hover:underline underline-offset-4">
                <Pencil aria-hidden className="size-4" />
                Изменить заявку
              </button>
            )}
            <button type="button" onClick={onDelete} className="min-h-11 font-semibold text-red-800 flex items-center gap-2 cursor-pointer hover:underline underline-offset-4">
              <Trash2 aria-hidden className="size-4" />
              Удалить заявку
            </button>
          </div>
        </section>
        {talk.status === "approved" && (
          <aside className="bg-white rounded-2xl p-5 sm:p-6">
            <h3 className="font-bold text-lg mb-3">Не пропустите начало</h3>
            <ReminderPanel talk={talk} />
          </aside>
        )}
      </div>
    </div>
  );
}
