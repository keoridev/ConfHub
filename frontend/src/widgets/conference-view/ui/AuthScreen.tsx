import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatPeriod, useConferencePage, useConferenceTheme } from "~entities/conference";
import { useSectionsQuery } from "~entities/talk/api/queries";
import { pathKeys } from "~shared/lib";
import { Rosette } from "./Rosette";

const ignore = () => {};

/** Sign-in pages: the conference with its sign on one side, the form on the other */
export function AuthScreen({ children }: { children: ReactNode }) {
  const { page, isLoading } = useConferencePage();
  const { data: sections } = useSectionsQuery();
  useConferenceTheme();
  const bands = useMemo(() => (sections ?? []).map((s) => ({ id: s.id, title: s.title, talks: 1 })), [sections]);

  return (
    <div className="min-h-dvh grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] max-lg:grid-rows-[auto_1fr] bg-paper text-brand">
      <aside className="relative overflow-hidden bg-brand-deep text-white px-4 sm:px-8 lg:px-12 py-5 lg:py-10 flex flex-col justify-between gap-6 lg:sticky lg:top-0 lg:h-dvh">
        {!isLoading && (
          <Rosette
            seed={page.name}
            bands={bands}
            activeId={null}
            onActiveChange={ignore}
            onSelect={ignore}
            className="absolute pointer-events-none aspect-square w-[22rem] -right-32 -top-28 opacity-50 lg:w-[46rem] lg:-right-72 lg:-top-40 lg:opacity-100"
          />
        )}
        <Link to={pathKeys.root} viewTransition className="relative flex items-center gap-3 w-fit font-bold text-lg">
          <img src="/logo-mark.png" alt="" className="size-10 rounded-lg bg-white" />
          Conf-Hub
        </Link>
        {!isLoading && (
          <div className="relative cover-line [text-shadow:0_0_30px_var(--brand-deep)]">
            <p className="max-lg:hidden text-white/85 max-w-md text-pretty">{page.kind}</p>
            <p className="lg:mt-3 font-display font-semibold text-xl sm:text-2xl lg:text-[clamp(2rem,3vw,3rem)] leading-[1.1] tracking-tight max-w-xl text-balance">
              {page.name}
            </p>
            <p className="mt-2 lg:mt-5 text-white/85">
              {formatPeriod(page.startsOn, page.endsOn)}
              {page.city && `, ${page.city}`}
            </p>
          </div>
        )}
      </aside>
      <main className="px-4 sm:px-8 lg:px-16 py-8 lg:py-14 flex justify-center lg:items-center">
        <div className="w-full max-w-lg">{children}</div>
      </main>
    </div>
  );
}
