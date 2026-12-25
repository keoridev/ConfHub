import { Link } from "react-router-dom";
import { pathKeys } from "~shared/lib";

const back = `redirect=${encodeURIComponent(pathKeys.submission)}`;

/** What applying looks like, shown before asking a guest to register */
export function GuestAuthCard({ until }: { until: string }) {
  const steps = [
    ["Зарегистрируйтесь", "Нужны имя, логин и пароль. Это займёт минуту."],
    ["Опишите доклад", "Тема, секция, ключевые слова и аннотация от 250 символов. Черновик сохраняется сам."],
    ["Приложите работу", "Файл Word, PowerPoint или PDF до 10 МБ. Можно и без файла."],
    ["Дождитесь решения жюри", "Оно появится здесь же. Одобренному докладу назначат день, время и аудиторию."],
  ];
  return (
    <section className="bg-white rounded-2xl p-5 sm:p-10">
      <ol className="space-y-6">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-4">
            <span className="size-9 shrink-0 rounded-full bg-gold text-brand-deep font-display font-bold flex items-center justify-center">
              {i + 1}
            </span>
            <div className="pt-1">
              <h2 className="font-bold text-lg leading-snug">{title}</h2>
              <p className="mt-1 text-brand/85 leading-relaxed max-w-xl">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-9 flex flex-col sm:flex-row gap-3">
        <Link to={`${pathKeys.login}?tab=register&${back}`} className="btn-gold">
          Зарегистрироваться
        </Link>
        <Link to={`${pathKeys.login}?${back}`} className="btn-line">
          У меня уже есть аккаунт
        </Link>
      </div>
      <p className="mt-5 text-brand/85">Участие бесплатное. Заявки принимаются до {until}.</p>
    </section>
  );
}
