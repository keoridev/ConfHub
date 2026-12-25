import { Link } from "react-router-dom";
import { pathKeys } from "~shared/lib";

export function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-16 sm:py-24 text-[#1a4d3e]">
      <h1 className="text-2xl sm:text-4xl font-black tracking-tight">Такой страницы нет</h1>
      <p className="mt-3 leading-relaxed">Возможно, ссылка устарела или в адресе опечатка.</p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link to={pathKeys.program} className="px-5 py-3 rounded-xl bg-[#1a4d3e] hover:bg-[#143d31] text-white text-sm font-bold">
          Программа конференции
        </Link>
        <Link to={pathKeys.root} className="px-5 py-3 rounded-xl border border-[#1a4d3e]/30 hover:bg-[#1a4d3e]/8 text-sm font-bold">
          На главную
        </Link>
      </div>
    </div>
  );
}
