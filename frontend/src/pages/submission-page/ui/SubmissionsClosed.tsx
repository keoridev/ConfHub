import { Link } from "react-router-dom";
import { pathKeys } from "~shared/lib";

interface SubmissionsClosedProps {
  until: string;
  isGuest: boolean;
  hasTalks: boolean;
}

export function SubmissionsClosed({ until, isGuest, hasTalks }: SubmissionsClosedProps) {
  return (
    <section className="max-w-2xl p-5 sm:p-7 rounded-2xl bg-white border border-[#1a4d3e]/20 text-[#1a4d3e] space-y-3">
      <h2 className="text-xl font-bold">Приём заявок закрыт</h2>
      <p className="leading-relaxed">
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
            className="px-5 py-3 rounded-xl bg-[#1a4d3e] hover:bg-[#143d31] text-white text-sm font-bold"
          >
            Войти
          </Link>
        )}
        <Link
          to={pathKeys.program}
          className="px-5 py-3 rounded-xl border border-[#1a4d3e]/30 hover:bg-[#1a4d3e]/8 text-sm font-bold"
        >
          Программа конференции
        </Link>
      </div>
    </section>
  );
}
