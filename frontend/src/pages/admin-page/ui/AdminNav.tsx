import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { TAB_GROUPS, tabHref, type Tab } from "../model/tabs";

/** A column of groups on a wide screen, one scrolling row on a phone */
export function AdminNav({ active, badges }: { active: Tab; badges: Partial<Record<Tab, number>> }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = row.current;
    const link = nav?.querySelector<HTMLElement>("[aria-current]");
    // Only the row itself scrolls: scrollIntoView would move the page too
    if (nav && link) nav.scrollTo({ left: link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  return (
    <nav
      ref={row}
      aria-label="Разделы управления"
      className="relative max-lg:sticky max-lg:top-14 sm:max-lg:top-16 z-30 max-lg:-mx-4 max-lg:px-4 sm:max-lg:-mx-6 sm:max-lg:px-6 max-lg:py-2.5 max-lg:bg-paper/95 max-lg:backdrop-blur flex max-lg:overflow-x-auto [scrollbar-width:none] gap-1.5 lg:flex-col lg:gap-7 lg:sticky lg:top-24 self-start"
    >
      {TAB_GROUPS.map((group) => (
        <div key={group.title} className="contents lg:block">
          <p className="max-lg:hidden px-4 mb-1.5 text-sm text-brand/75">{group.title}</p>
          <div className="contents lg:flex lg:flex-col lg:gap-0.5">
            {group.tabs.map(({ id, label, icon: Icon }) => {
              const isActive = id === active;
              const badge = badges[id] ?? 0;
              return (
                <Link
                  key={id}
                  to={tabHref(id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`shrink-0 h-11 px-4 rounded-full lg:rounded-xl flex items-center gap-2.5 font-semibold whitespace-nowrap transition-colors ${
                    isActive ? "bg-brand text-white" : "max-lg:bg-white hover:bg-brand/10"
                  }`}
                >
                  <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
                  {label}
                  {badge > 0 && (
                    <span className="ml-auto min-w-6 h-6 px-1.5 rounded-full bg-gold text-brand-deep text-sm font-bold tabular-nums flex items-center justify-center">
                      {badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
