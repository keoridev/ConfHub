import { useEffect } from "react";
import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import "~app/index.css";
import { useConferencePage, useConferenceTheme } from "~entities/conference";
import { AppNavigation } from "~widgets/demo-nav/ui/DemoNav";

const TITLES: [prefix: string, title: string][] = [
  ["/support/offer", "Оферта"],
  ["/support/privacy", "Политика данных"],
  ["/support/report", "Отчёт о призовых фондах"],
  ["/support", "Поддержать"],
  ["/program", "Программа"],
  ["/conference", "Программа"],
  ["/submission", "Заявки"],
  ["/talk", "Доклад"],
  ["/jury", "Кабинет жюри"],
  ["/admin", "Управление"],
];

export const AppLayout = () => {
  const { pathname } = useLocation();
  const { page: conference } = useConferencePage();
  useConferenceTheme();
  useEffect(() => {
    const page = TITLES.find(([prefix]) => pathname.startsWith(prefix))?.[1];
    document.title = page ? `${page} | ${conference.shortName}` : conference.name;
  }, [pathname, conference.name, conference.shortName]);

  return (
    <div className="min-h-screen bg-paper text-foreground flex flex-col w-full max-w-full overflow-x-clip">
      <ScrollRestoration />
      <AppNavigation />

      <main className="flex-grow w-full max-w-full overflow-x-clip pb-20 md:pb-0">
        <Outlet />
      </main>
    </div>
  );
};
