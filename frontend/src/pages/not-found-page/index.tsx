import { Link } from "react-router-dom";
import { pathKeys } from "~shared/lib";

export function NotFoundPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-28 text-brand">
      <h1 className="font-display font-semibold text-4xl sm:text-6xl tracking-[-0.03em]">Такой страницы нет</h1>
      <p className="mt-4 text-lg text-brand/85">Возможно, ссылка устарела или в адресе опечатка.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to={pathKeys.program} className="btn-gold">
          Открыть программу
        </Link>
        <Link to={pathKeys.root} className="btn-line">
          На главную
        </Link>
      </div>
    </div>
  );
}
