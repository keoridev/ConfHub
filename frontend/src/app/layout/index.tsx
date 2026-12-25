import { useEffect } from "react";
import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import "~app/index.css";
import { AppNavigation } from "~widgets/demo-nav/ui/DemoNav";

const TITLES: [prefix: string, title: string][] = [
  ["/support/offer", "Оферта"],
  ["/support/privacy", "Политика данных"],
  ["/support/report", "Отчёт о призовых фондах"],
  ["/support", "Поддержать"],
  ["/program", "Программа"],
  ["/conference", "Программа"],
  ["/submission", "Подача заявки"],
  ["/talk", "Доклад"],
  ["/jury", "Кабинет жюри"],
  ["/admin", "Админ-панель"],
];

export const AppLayout = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const page = TITLES.find(([prefix]) => pathname.startsWith(prefix))?.[1];
    document.title = page ? `${page} | Conf-Hub` : "Conf-Hub: научно-практическая конференция 2026";
  }, [pathname]);

  return (
    <div className="min-h-screen bg-[#f5f3ed] text-foreground flex flex-col w-full max-w-full overflow-x-clip">
      <ScrollRestoration />
      <AppNavigation />

      <main className="flex-grow w-full max-w-full overflow-x-clip pb-20 md:pb-8">
        <Outlet />
      </main>
    </div>
  );
};
