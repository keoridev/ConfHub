import { Link } from "react-router-dom";
import { pathKeys } from "~shared/lib";

interface SubmissionsClosedProps {
  until: string;
  isGuest: boolean;
  hasTalks: boolean;
}

export function SubmissionsClosed({ until, isGuest, hasTalks }: SubmissionsClosedProps) {
  return (
    <section className="p-5 sm:p-8 rounded-2xl bg-white space-y-3">
      <h2 className="font-display font-semibold text-2xl tracking-tight">Приём заявок закрыт</h2>
      <p className="leading-relaxed max-w-2xl">
        Новые заявки принимались до {until}.{" "}
        {isGuest
          ? "Если вы уже подали заявку, войдите, чтобы увидеть решение жюри или доработать её."
          : hasTalks
          ? "Поданные заявки можно открыть и доработать, если жюри их вернуло."
          : "Готовые доклады можно посмотреть в программе."}
      </p>
      <div className="flex flex-wrap gap-3 pt-1">
        {isGuest && (
          <Link
            to={`${pathKeys.login}?redirect=${encodeURIComponent(pathKeys.submission)}`}
            className="btn-brand"
          >
            Войти
          </Link>
        )}
        <Link
          to={pathKeys.program}
          className="btn-line"
        >
          Программа конференции
        </Link>
      </div>
    </section>
  );
}
