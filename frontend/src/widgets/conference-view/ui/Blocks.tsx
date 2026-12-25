import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { formatPeriod, periodPhase, type ConferencePage } from "~entities/conference";
import type { Section } from "~entities/talk/model/types";
import { getSectionMeta, pathKeys, sectionInk, talksCount } from "~shared/lib";
import { Block } from "~shared/ui";

export function StagesBlock({ page }: { page: ConferencePage }) {
  if (page.stages.length === 0) return null;
  return (
    <Block title="Этапы">
      <ol>
        {page.stages.map((s, i) => {
          const phase = periodPhase(s.from, s.to);
          const isLast = i === page.stages.length - 1;
          return (
            <li key={i} className="relative grid grid-cols-[1.75rem_1fr] sm:grid-cols-[1.75rem_11rem_1fr] gap-x-4 pb-8 last:pb-0">
              {!isLast && (
                <span
                  aria-hidden
                  className={`absolute left-[0.8125rem] top-7 bottom-0 w-0.5 ${phase === "after" ? "bg-brand" : "bg-brand/20"}`}
                />
              )}
              <span
                aria-hidden
                className={`size-7 rounded-full flex items-center justify-center ${
                  phase === "after"
                    ? "bg-brand text-white"
                    : phase === "now"
                    ? "bg-gold ring-4 ring-gold/30"
                    : "border-2 border-brand/30 bg-paper"
                }`}
              >
                {phase === "after" && <Check className="size-4" strokeWidth={3} />}
              </span>
              <p className="pt-0.5 text-brand/80 sm:font-medium">
                {formatPeriod(s.from, s.to, false)}
                {phase === "now" && <span className="ml-2 sm:ml-0 sm:block font-bold text-gold-ink">идёт сейчас</span>}
                {phase === "after" && <span className="sr-only"> (завершён)</span>}
              </p>
              <div className="col-start-2 sm:col-start-3 pt-0.5">
                <h3 className="font-display font-semibold text-lg leading-snug text-brand">{s.title}</h3>
                {s.text && <p className="mt-1 text-brand/80 leading-relaxed max-w-prose">{s.text}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </Block>
  );
}

export function SectionsBlock({ sections, counts }: { sections: Section[]; counts: Map<number, number> }) {
  if (sections.length === 0) return null;
  return (
    <Block title="Секции" note="Откройте секцию, чтобы увидеть её доклады в программе.">
      <ul className="grid md:grid-cols-2 gap-x-10">
        {sections.map((s) => {
          const meta = getSectionMeta(s.title);
          const Icon = meta.icon;
          const count = counts.get(s.id) ?? 0;
          return (
            <li key={s.id} className="border-t border-brand/20">
              <Link
                to={`${pathKeys.program}?section=${s.id}`}
                viewTransition
                className="group flex gap-4 py-4 h-full text-brand"
              >
                <span
                  aria-hidden
                  className="size-11 rounded-full flex items-center justify-center shrink-0 text-white transition-[border-radius] duration-300 group-hover:rounded-xl"
                  style={{ backgroundColor: sectionInk(s) }}
                >
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug group-hover:underline underline-offset-4 decoration-2">
                    {s.title}
                  </span>
                  <span className="block mt-1 text-sm text-brand/75">
                    {[count > 0 && talksCount(count), s.supervisor].filter(Boolean).join(". ")}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Block>
  );
}

export function OrganizersBlock({ page }: { page: ConferencePage }) {
  if (page.organizers.length === 0) return null;
  return (
    <Block title="Организаторы">
      <ul className="grid md:grid-cols-2 gap-x-10 gap-y-8">
        {page.organizers.map((o, i) => (
          <li key={i} className="border-t-2 border-brand pt-4 text-brand">
            {o.role && <p className="text-sm text-brand/75">{o.role}</p>}
            <h3 className="mt-1 font-display font-semibold text-lg leading-snug text-pretty">{o.name}</h3>
            {o.text && <p className="mt-2 text-brand/80 leading-relaxed">{o.text}</p>}
          </li>
        ))}
      </ul>
    </Block>
  );
}
