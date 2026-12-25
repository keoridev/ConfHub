import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Download, FileText, Link2, Star, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import {
  formatDayLabel,
  formatFullDay,
  toLocalDayMinutes,
  useScheduleSettingsQuery,
  useSubmissions,
} from "~entities/conference";
import { coAuthorLabels, fmtTime, isLiveNow } from "~entities/talk";
import {
  useAdminDeleteTalkMutation,
  useCurrentUserQuery,
  useDeleteMyTalkMutation,
  useSectionsQuery,
  useTalkQuery,
  useTalksQuery,
} from "~entities/talk/api/queries";
import { downloadDocument } from "~entities/talk/lib/downloadDocument";
import { ReminderPanel } from "~features/talk-reminder";
import { copyText, pathKeys, sectionInk, useNow } from "~shared/lib";
import { roomLabel } from "~shared/lib/roomLabel";
import { ConfirmDeleteTalkModal } from "~shared/ui";
import { TalkRow } from "~widgets/schedule/ui/TalkRow";

export function TalkPage() {
  const { talkId = "" } = useParams();
  const navigate = useNavigate();
  const { settings } = useScheduleSettingsQuery();
  const { data: talk, isLoading } = useTalkQuery(Number(talkId));
  const { data: talks = [] } = useTalksQuery();
  const { data: sections = [] } = useSectionsQuery();
  const { data: user } = useCurrentUserQuery();
  const submissions = useSubmissions();
  const removeAny = useAdminDeleteTalkMutation();
  const removeMine = useDeleteMyTalkMutation();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  useNow(30_000); // keeps «Идёт сейчас» true to the clock

  if (isLoading) {
    return (
      <div role="status" aria-label="Загрузка доклада" className="animate-pulse">
        <div className="h-72 bg-brand/15" />
      </div>
    );
  }

  if (!talk) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-brand">
        <h1 className="font-display font-semibold text-3xl tracking-tight">Доклад не найден</h1>
        <p className="mt-3 text-brand/85 leading-relaxed">
          Возможно, жюри ещё не одобрило его или заявку удалили. Одобренные доклады есть в программе.
        </p>
        <Link to={pathKeys.program} viewTransition className="btn-brand mt-6">
          Открыть программу
        </Link>
      </div>
    );
  }

  const section = sections.find((s) => s.id === (talk.sectionId ?? talk.section?.id)) ?? talk.section;
  const joinUrl = talk.meetingUrl || section?.meetingUrl;
  const canModerate = user?.role === "admin" || user?.role === "jury";
  const canDelete = canModerate || (user && Number(user.id) === Number(talk.authorId));
  const remove = canModerate ? removeAny : removeMine;
  const isTimed = Boolean(talk.startTime && talk.endTime);
  const words = talk.tags?.length ? talk.tags : talk.keywords ?? [];
  const day = talk.startTime ? toLocalDayMinutes(talk.startTime).day : "";
  const others = talks
    .filter((t) => t.id !== talk.id && (t.sectionId ?? t.section?.id) === section?.id)
    .sort((a, b) => (a.startTime ?? "9").localeCompare(b.startTime ?? "9"))
    .slice(0, 4);

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(talk.id);
      toast.success("Доклад удалён");
      setIsDeleteOpen(false);
      navigate(canModerate || !user ? pathKeys.program : pathKeys.submission);
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || "Доклад не удалился. Попробуйте ещё раз.");
    }
  };

  const people: [string, string | undefined][] = [
    ["Докладчик", [talk.speakerName, talk.gradeOrGroup].filter(Boolean).join(", ")],
    ["Соавторы", coAuthorLabels(talk.coAuthors).join(", ")],
    ["Научный руководитель", talk.supervisor],
    ["Учебное заведение", talk.university],
    ["Почта", talk.authorEmail],
  ];

  return (
    <article className="text-brand">
      {/* The colour of the section is the same on its sign, in the programme and here */}
      <header className="text-white" style={{ backgroundColor: sectionInk(section) }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-10 sm:pb-14">
          <button
            type="button"
            onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate(pathKeys.program))}
            className="-ml-2 px-2 min-h-11 flex items-center gap-2 font-semibold cursor-pointer hover:underline underline-offset-4"
          >
            <ArrowLeft aria-hidden className="size-5" />
            Назад
          </button>
          {section && (
            <Link
              to={`${pathKeys.program}?section=${section.id}`}
              viewTransition
              className="mt-6 inline-block text-lg leading-snug underline underline-offset-4 decoration-white/50 hover:decoration-white max-w-3xl"
            >
              {section.title}
            </Link>
          )}
          <h1
            style={{ viewTransitionName: "talk-title" }}
            className="mt-3 font-display font-semibold text-[clamp(1.75rem,4.2vw,3.25rem)] leading-[1.12] tracking-[-0.025em] text-pretty break-words max-w-4xl"
          >
            {talk.title}
          </h1>
          <p className="mt-5 text-lg">
            {talk.speakerName}
            {talk.gradeOrGroup && `, ${talk.gradeOrGroup}`}
          </p>
          {(talk.isKeynote || talk.format === "online" || isLiveNow(talk)) && (
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 font-semibold">
              {isLiveNow(talk) && (
                <span className="flex items-center gap-2">
                  <span aria-hidden className="size-2.5 rounded-full bg-white animate-pulse" />
                  Идёт сейчас
                </span>
              )}
              {talk.isKeynote && (
                <span className="flex items-center gap-2">
                  <Star aria-hidden className="size-5 fill-current" />
                  Ключевой доклад секции
                </span>
              )}
              {talk.format === "online" && (
                <span className="flex items-center gap-2">
                  <Video aria-hidden className="size-5" />
                  Онлайн
                </span>
              )}
            </p>
          )}
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 grid lg:grid-cols-[1fr_21rem] gap-8 lg:gap-14 items-start">
        <aside className="lg:order-last lg:sticky lg:top-24 bg-white rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            {isTimed ? (
              <>
                <p className="font-display font-semibold text-3xl tracking-tight tabular-nums">
                  {fmtTime(talk.startTime!)}–{fmtTime(talk.endTime!)}
                </p>
                <p className="mt-1">
                  {formatFullDay(day)}, {formatDayLabel(day).split(", ")[0]}
                </p>
              </>
            ) : (
              <>
                <p className="font-display font-semibold text-2xl tracking-tight">Время уточняется</p>
                <p className="mt-1 text-brand/85">
                  Выступление займёт {talk.isKeynote ? settings.keynoteMinutes : settings.talkMinutes} минут
                </p>
              </>
            )}
            {talk.room?.name && <p className="mt-1 font-semibold">{roomLabel(talk.room.name)}</p>}
          </div>

          {talk.status === "approved" && <ReminderPanel talk={talk} />}

          {joinUrl ? (
            <a href={joinUrl} target="_blank" rel="noopener noreferrer" className="btn-brand w-full">
              <Video aria-hidden className="size-5" />
              Подключиться к встрече
            </a>
          ) : (
            talk.format === "online" && (
              <p className="text-sm text-brand/85">Ссылку на встречу оргкомитет добавит перед началом секции.</p>
            )
          )}

          <button
            type="button"
            onClick={async () => {
              if (await copyText(window.location.href)) toast.success("Ссылка скопирована");
              else toast.error("Не получилось скопировать. Возьмите ссылку из адресной строки.");
            }}
            className="min-h-11 font-semibold flex items-center gap-2 cursor-pointer hover:underline underline-offset-4"
          >
            <Link2 aria-hidden className="size-5" />
            Скопировать ссылку
          </button>
        </aside>

        <div className="min-w-0">
          <h2 className="font-display font-semibold text-2xl tracking-tight">О чём доклад</h2>
          <p className="mt-3 text-[1.0625rem] sm:text-lg leading-relaxed whitespace-pre-line break-words max-w-[65ch]">
            {talk.abstract}
          </p>
          {words.length > 0 && (
            <ul aria-label="Ключевые слова" className="mt-5 flex flex-wrap gap-2">
              {words.map((w) => (
                <li key={w}>
                  <Link
                    to={`${pathKeys.program}?q=${encodeURIComponent(w)}`}
                    viewTransition
                    className="block px-4 py-2 rounded-full bg-brand/8 hover:bg-brand/16 font-medium transition-colors"
                  >
                    {w}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {talk.document && (
            <button
              type="button"
              onClick={() => downloadDocument(talk, `/talks/${talk.id}/document`)}
              className="mt-8 w-full max-w-xl p-4 rounded-xl bg-white hover:bg-brand/8 flex items-center gap-4 text-left cursor-pointer transition-colors"
            >
              <FileText aria-hidden className="size-8 shrink-0" strokeWidth={1.5} />
              <span className="min-w-0 flex-1">
                <span className="block font-bold break-words">{talk.document.originalName}</span>
                <span className="block text-sm text-brand/80">Скачать работу</span>
              </span>
              <Download aria-hidden className="size-6 shrink-0" />
            </button>
          )}

          <dl className="mt-10 divide-y divide-brand/15 border-y border-brand/15">
            {people
              .filter(([, value]) => value)
              .map(([name, value]) => (
                <div key={name} className="py-3 grid sm:grid-cols-[13rem_1fr] gap-x-6">
                  <dt className="text-brand/80">{name}</dt>
                  <dd className="font-semibold break-words">{value}</dd>
                </div>
              ))}
          </dl>

          {canDelete && (
            <button
              type="button"
              onClick={() => setIsDeleteOpen(true)}
              className="mt-6 min-h-11 font-semibold text-red-800 flex items-center gap-2 cursor-pointer hover:underline underline-offset-4"
            >
              <Trash2 aria-hidden className="size-4" />
              Удалить доклад
            </button>
          )}
        </div>
      </div>

      {others.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
          <h2 className="font-display font-semibold text-2xl tracking-tight">Ещё в этой секции</h2>
          <div className="mt-4 grid lg:grid-cols-2 gap-3">
            {others.map((t) => (
              <div key={t.id} className="bg-white rounded-xl overflow-hidden">
                <TalkRow talk={t} showSection={false} />
              </div>
            ))}
          </div>
        </section>
      )}

      {submissions.isOpen && (
        <section className="bg-brand-deep text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h2 className="font-display font-semibold text-2xl tracking-tight">Хотите выступить тоже?</h2>
              <p className="mt-1 text-white/85">Заявки принимаются до {submissions.until}.</p>
            </div>
            <Link to={pathKeys.submission} viewTransition className="btn-gold self-start sm:self-auto">
              Подать заявку
            </Link>
          </div>
        </section>
      )}

      <ConfirmDeleteTalkModal
        isOpen={isDeleteOpen}
        talkTitle={talk.title}
        speakerName={talk.speakerName}
        sectionTitle={section?.title}
        isPending={remove.isPending}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={confirmDelete}
      />
    </article>
  );
}

export const talkPageRoute = { element: <TalkPage /> };
