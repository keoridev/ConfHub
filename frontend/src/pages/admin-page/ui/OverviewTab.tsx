import { Link } from "react-router-dom";
import { CircleCheck } from "lucide-react";
import {
  formatFullDay,
  formatPeriod,
  periodPhase,
  useConferencePage,
  useScheduleSettingsQuery,
  useSubmissions,
} from "~entities/conference";
import type { Section, Talk } from "~entities/talk/model/types";
import { useDonationSummaryQuery } from "~features/donations/api/donationsApi";
import { getSectionMeta, pathKeys, plural, sectionInk, talksCount } from "~shared/lib";
import { tabHref } from "../model/tabs";
import { STATUSES, sectionIdOf } from "../model/types";
import { Panel, TabHeader } from "./parts";

interface Todo {
  title: string;
  text: string;
  action: string;
  to: string;
}

/** What needs a person first, numbers second */
export function OverviewTab({ talks, sections }: { talks: Talk[]; sections: Section[] }) {
  const { page } = useConferencePage();
  const submissions = useSubmissions();
  const todos = useTodos(talks, sections);

  return (
    <>
      <TabHeader title="Обзор" text="Что сейчас требует вашего внимания и как идёт подготовка." />

      <div className="grid xl:grid-cols-[1fr_21rem] gap-6 items-start">
        <Panel title={todos.length > 0 ? "Что сделать" : undefined}>
          {todos.length === 0 ? (
            <div className="flex items-start gap-4">
              <CircleCheck aria-hidden className="size-9 shrink-0 text-emerald-700" strokeWidth={1.5} />
              <div>
                <h2 className="font-display font-semibold text-2xl tracking-tight">Всё готово</h2>
                <p className="mt-1 text-brand/85">Заявки разобраны, у докладов есть время и аудитории.</p>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-brand/12 -my-4">
              {todos.map((t) => (
                <li key={t.title} className="py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                  <div className="min-w-0 flex-1 basis-72">
                    <p className="font-bold leading-snug">{t.title}</p>
                    <p className="mt-0.5 text-brand/80">{t.text}</p>
                  </div>
                  <Link to={t.to} className="btn-line min-h-11!">
                    {t.action}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <section className="rounded-2xl bg-brand-deep text-white p-5 sm:p-7">
          <p className="text-white/80">{formatPeriod(page.startsOn, page.endsOn)}</p>
          <h2 className="mt-1 font-display font-semibold text-xl leading-snug text-balance">{page.name}</h2>
          <p className="mt-5 pt-4 border-t border-white/25 font-semibold">
            {submissions.isOpen ? "Приём заявок открыт" : "Приём заявок закрыт"}
          </p>
          <p className="text-white/80">
            {submissions.isOpen ? "Последний день" : "Закончился"} {submissions.until}
          </p>
          <div className="mt-5 flex flex-wrap xl:flex-col gap-2.5">
            <Link to={tabHref("page")} className="btn-gold min-h-11!">
              Изменить тексты и вид
            </Link>
            <Link to={pathKeys.root} className="btn-on-dark min-h-11!">
              Посмотреть на сайте
            </Link>
          </div>
        </section>
      </div>

      <Panel title={`Всего ${talksCount(talks.length)}`} text="Нажмите на состояние или секцию, чтобы увидеть эти доклады.">
        <StatusBar talks={talks} />
        <SectionLoad talks={talks} sections={sections} />
      </Panel>
    </>
  );
}

function useTodos(talks: Talk[], sections: Section[]): Todo[] {
  const { page, isCustom: isPageCustom, isLoading } = useConferencePage();
  const { settings, isCustom: areRulesCustom } = useScheduleSettingsQuery();
  const { data: fund } = useDonationSummaryQuery();
  if (isLoading) return [];

  const todos: Todo[] = [];
  const phase = periodPhase(page.startsOn, page.endsOn);
  const pending = talks.filter((t) => t.status === "pending_review").length;
  const noTime = talks.filter((t) => t.status === "approved" && !t.startTime).length;
  const donations = (fund?.sections ?? []).reduce((n, s) => n + s.pendingCount, 0);

  if (pending > 0)
    todos.push({
      title: `${plural(pending, "заявка ждёт", "заявки ждут", "заявок ждут")} решения жюри`,
      text: "Авторы увидят ответ сразу после решения.",
      action: "Открыть заявки",
      to: pathKeys.jury,
    });
  if (noTime > 0)
    todos.push({
      title: `${plural(noTime, "одобренный доклад", "одобренных доклада", "одобренных докладов")} без времени`,
      text: "Они есть в программе, но без аудитории и часа.",
      action: "Назначить время",
      to: `${pathKeys.jury}?status=approved`,
    });
  if (donations > 0)
    todos.push({
      title: `${plural(donations, "взнос", "взноса", "взносов")} в призовой фонд без проверки`,
      text: "Сверьте поступления со счётом.",
      action: "Проверить взносы",
      to: tabHref("donations"),
    });
  if (phase === "after")
    todos.push({
      title: "Конференция завершилась",
      text: "Когда начнёте готовить следующую, поменяйте название, даты и цвета.",
      action: "Обновить тексты",
      to: tabHref("page"),
    });
  else if (!isPageCustom)
    todos.push({
      title: "Проверьте название, даты и организаторов",
      text: "Сейчас на главной странице стандартные тексты.",
      action: "Проверить тексты",
      to: tabHref("page"),
    });

  const outside = settings.days.filter((d) => d < page.startsOn || d > page.endsOn);
  if (outside.length > 0)
    todos.push({
      title: "Дни докладов не совпадают с датами конференции",
      text: `${outside.map(formatFullDay).join(", ")}: вне дат ${formatPeriod(page.startsOn, page.endsOn)}.`,
      action: "Исправить дни",
      to: tabHref("rules"),
    });
  else if (!areRulesCustom)
    todos.push({
      title: "Проверьте дни и время докладов",
      text: "По ним жюри расставляет доклады. Сейчас стоят стандартные.",
      action: "Проверить время",
      to: tabHref("rules"),
    });

  const nobody = sections.filter((s) => !s.supervisor).length;
  if (nobody > 0)
    todos.push({
      title: `${plural(nobody, "секция", "секции", "секций")} без ответственного`,
      text: "Участникам не к кому обратиться с вопросом.",
      action: "Указать",
      to: tabHref("sections"),
    });
  const online = new Set(
    talks
      .filter((t) => t.status === "approved" && t.format === "online" && !t.meetingUrl)
      .map(sectionIdOf)
      .filter((id) => !sections.find((s) => s.id === id)?.meetingUrl)
  ).size;
  if (online > 0)
    todos.push({
      title: `${plural(online, "секции", "секциям", "секциям")} нужна ссылка для онлайн-докладов`,
      text: "Без неё докладчики не смогут подключиться.",
      action: "Добавить ссылку",
      to: tabHref("sections"),
    });
  return todos;
}

function StatusBar({ talks }: { talks: Talk[] }) {
  const parts = STATUSES.map((s) => ({ ...s, count: talks.filter((t) => t.status === s.id).length }));
  return (
    <>
      <div aria-hidden className="flex gap-0.5 h-4 rounded-full overflow-hidden bg-brand/12">
        {parts.map((p) => p.count > 0 && <span key={p.id} className={p.dot} style={{ flexGrow: p.count }} />)}
      </div>
      <ul className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-x-6">
        {parts.map((p) => (
          <li key={p.id}>
            <Link to={tabHref("talks", { status: p.id })} className="min-h-11 flex items-center gap-2.5 hover:underline underline-offset-4">
              <span aria-hidden className={`size-3 rounded-full shrink-0 ${p.dot}`} />
              <span>
                <strong className="tabular-nums">{p.count}</strong> {p.many.toLowerCase()}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function SectionLoad({ talks, sections }: { talks: Talk[]; sections: Section[] }) {
  const rows = sections.map((s) => ({ section: s, count: talks.filter((t) => sectionIdOf(t) === s.id).length }));
  const most = Math.max(1, ...rows.map((r) => r.count));
  if (rows.length === 0) return null;
  return (
    <ul className="mt-6 pt-4 border-t border-brand/12 grid md:grid-cols-2 gap-x-10">
      {rows.map(({ section, count }) => (
        <li key={section.id}>
          <Link
            to={tabHref("talks", { section: String(section.id) })}
            title={section.title}
            className="group grid grid-cols-[1fr_5rem_2rem] items-center gap-3 min-h-11"
          >
            <span className="truncate group-hover:underline underline-offset-4">{getSectionMeta(section.title).shortTitle}</span>
            <span aria-hidden className="h-2 rounded-full bg-brand/10 overflow-hidden">
              <span className="block h-full rounded-full" style={{ width: `${(count / most) * 100}%`, backgroundColor: sectionInk(section) }} />
            </span>
            <span className="text-right font-semibold tabular-nums">{count}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
