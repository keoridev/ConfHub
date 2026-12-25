import { AlertTriangle, Check, X, type LucideIcon } from "lucide-react";
import type { Talk } from "~entities/talk/model/types";

export type TalkStatus = Talk["status"];

export const STATUSES: { id: TalkStatus; label: string; empty: string }[] = [
  {
    id: "pending_review",
    label: "Ждут решения",
    empty: "Все заявки разобраны. Новые появятся здесь сами, обновлять страницу не нужно.",
  },
  { id: "needs_revision", label: "На доработке", empty: "Сейчас ни один автор не исправляет заявку." },
  { id: "approved", label: "Одобрены", empty: "Одобренных докладов пока нет." },
  { id: "rejected", label: "Отклонены", empty: "Отклонённых заявок нет." },
];

export type Decision = "approved" | "needs_revision" | "rejected";

/** The same words are used in the guide, on the buttons and in the decision window */
export const DECISIONS: Record<
  Decision,
  { button: string; title: string; when: string; author: string; undo: string; icon: LucideIcon; ink: string }
> = {
  approved: {
    button: "Одобрить",
    title: "Одобрить и поставить в программу",
    when: "Работа готова к выступлению",
    author: "Автор видит аудиторию, день и время. Доклад сразу появляется в программе для всех.",
    undo: "Время и аудиторию можно поменять. Можно вернуть доклад на доработку, тогда его место в программе освободится.",
    icon: Check,
    ink: "text-emerald-800",
  },
  needs_revision: {
    button: "На доработку",
    title: "Вернуть на доработку",
    when: "Тема подходит, но что-то надо исправить",
    author: "Автор видит ваш комментарий, исправляет заявку и отправляет её снова.",
    undo: "После исправления заявка сама вернётся в «Ждут решения». Одобрить её можно и не дожидаясь правок.",
    icon: AlertTriangle,
    ink: "text-amber-800",
  },
  rejected: {
    button: "Отклонить",
    title: "Отклонить заявку",
    when: "Работа не подходит конференции",
    author: "Автор видит причину. Исправить и отправить эту заявку снова уже не может.",
    undo: "Если передумаете, откройте заявку в «Отклонены» и примите другое решение.",
    icon: X,
    ink: "text-red-800",
  },
};

export const COMMENT_PRESETS: Record<"needs_revision" | "rejected", { label: string; text: string }[]> = {
  needs_revision: [
    {
      label: "Нет методов и результатов",
      text: "Дополните аннотацию: опишите методы исследования и конкретные результаты.",
    },
    { label: "Тема не для этой секции", text: "Уточните, как тема связана с выбранной секцией, или выберите другую секцию." },
    { label: "Оформление и источники", text: "Проверьте оформление и список литературы в файле работы." },
    { label: "Файл не тот", text: "Файл не открывается или не соответствует аннотации. Загрузите правильный файл." },
  ],
  rejected: [
    { label: "Не по теме конференции", text: "Тема доклада не соответствует направлениям конференции." },
    { label: "Повторная заявка", text: "Такая заявка уже подана, поэтому эту мы закрываем." },
    { label: "Нет самостоятельной работы", text: "В работе нет собственного исследования автора: только пересказ источников." },
  ],
};
