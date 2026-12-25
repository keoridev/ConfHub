import { useDialog } from "~shared/lib/useDialog";
import { X } from "lucide-react";
import type { ScheduleSettings } from "~entities/conference";
import { plural } from "~shared/lib";
import { DECISIONS } from "../model/types";

interface JuryGuideProps {
  isOpen: boolean;
  onClose: () => void;
  schedule: ScheduleSettings;
}

/** Everything a jury member needs to know, readable in two minutes */
export function JuryGuide({ isOpen, onClose, schedule }: JuryGuideProps) {
  const ref = useDialog(isOpen, onClose);
  if (!isOpen) return null;
  const minutes = (n: number) => plural(n, "минута", "минуты", "минут");

  const steps = [
    {
      title: "Выберите свою секцию",
      text: "Над списком заявок есть выбор секции. Оставьте только свою, чтобы не решать за коллег. Сайт запомнит выбор.",
    },
    {
      title: "Откройте заявку и прочитайте её",
      text: "Слева список, справа сама заявка: автор, аннотация, файл работы и автоматическая проверка. Проверка только подсказывает, решение всегда за вами.",
    },
    {
      title: "Примите решение",
      text: "Три кнопки внизу заявки. Нажатие ещё ничего не отправляет: сначала откроется окно, где можно всё проверить или отменить.",
    },
    {
      title: "Для одобренного доклада выберите место и время",
      text: `Сайт сам предлагает первое свободное время и не даёт поставить два доклада в одну аудиторию. Секции работают с ${schedule.dayStart} до ${schedule.dayEnd}${
        schedule.lunchStart && schedule.lunchEnd ? `, перерыв с ${schedule.lunchStart} до ${schedule.lunchEnd}` : ""
      }.`,
    },
  ];

  const criteria = [
    ["Тема", "подходит выбранной секции"],
    ["Аннотация", "понятно, какую задачу решали, каким способом и что получилось"],
    ["Файл", "открывается, и в нём та же работа, что в аннотации"],
    ["Самостоятельность", "есть собственное исследование, а не только пересказ источников"],
    ["Формат", "для онлайн-доклада проверьте, что аудитория оснащена для подключения"],
  ];

  const questions = [
    [
      "Что такое ключевой доклад?",
      `Главный доклад секции. На него отводится ${minutes(schedule.keynoteMinutes)} вместо ${schedule.talkMinutes}, и обычно он выступает первым. Выбирайте один на секцию.`,
    ],
    [
      "Одобрил не то время. Что делать?",
      "Откройте доклад в «Одобрены» и нажмите «Изменить время». Старое место сразу освободится.",
    ],
    ["Нет свободного времени", "Выберите другой день или другую аудиторию. Часы работы и дни меняет оргкомитет."],
    [
      "Автор исправил заявку. Как я узнаю?",
      "Она снова появится в «Ждут решения». Список обновляется сам раз в минуту.",
    ],
  ];

  return (
    <div className="fixed inset-0 z-50 bg-brand-deep/70 overflow-y-auto sm:p-6 animate-in fade-in duration-200">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="jury-guide-title"
        className="relative mx-auto max-w-4xl min-h-full sm:min-h-0 bg-white sm:rounded-2xl text-brand p-5 sm:p-10 outline-none"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="absolute top-4 right-4 size-11 rounded-full hover:bg-brand/10 flex items-center justify-center cursor-pointer"
        >
          <X aria-hidden className="size-6" />
        </button>
        <h2 id="jury-guide-title" className="font-display font-semibold text-3xl tracking-tight pr-12">
          Как проверять заявки
        </h2>

        <ol className="mt-8 space-y-6">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span className="size-9 shrink-0 rounded-full bg-gold text-brand-deep font-display font-bold flex items-center justify-center">
                {i + 1}
              </span>
              <div className="pt-1">
                <h3 className="font-bold text-lg leading-snug">{step.title}</h3>
                <p className="mt-1 text-brand/85 max-w-2xl leading-relaxed">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <h3 className="mt-12 font-display font-semibold text-2xl tracking-tight">Что смотреть в работе</h3>
        <dl className="mt-4 divide-y divide-brand/15 border-y border-brand/15">
          {criteria.map(([name, text]) => (
            <div key={name} className="py-3 grid sm:grid-cols-[12rem_1fr] gap-x-6">
              <dt className="font-bold">{name}</dt>
              <dd className="text-brand/85">{text}</dd>
            </div>
          ))}
        </dl>

        <h3 className="mt-12 font-display font-semibold text-2xl tracking-tight">Что будет после решения</h3>
        <div className="mt-5 grid md:grid-cols-3 gap-8 md:gap-6">
          {Object.values(DECISIONS).map((d) => (
            <div key={d.title}>
              <h4 className={`flex items-center gap-2 font-bold text-lg ${d.ink}`}>
                <d.icon aria-hidden className="size-5" strokeWidth={2.5} />
                {d.button}
              </h4>
              <p className="mt-1 font-semibold">{d.when}</p>
              <p className="mt-3 text-brand/90 leading-relaxed">{d.author}</p>
              <p className="mt-3 text-sm text-brand/75">Если передумаете</p>
              <p className="text-brand/90 leading-relaxed">{d.undo}</p>
            </div>
          ))}
        </div>

        <h3 className="mt-12 font-display font-semibold text-2xl tracking-tight">Частые вопросы</h3>
        <div className="mt-4 divide-y divide-brand/15 border-y border-brand/15">
          {questions.map(([q, a]) => (
            <details key={q} className="group">
              <summary className="py-4 font-bold cursor-pointer list-none flex justify-between gap-4 [&::-webkit-details-marker]:hidden">
                {q}
                <span aria-hidden className="text-2xl leading-none font-normal transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pb-4 text-brand/85 max-w-2xl leading-relaxed">{a}</p>
            </details>
          ))}
        </div>

        <button type="button" onClick={onClose} className="btn-brand mt-10 w-full sm:w-auto">
          Понятно, к заявкам
        </button>
      </div>
    </div>
  );
}
