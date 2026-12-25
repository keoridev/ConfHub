import { useMemo } from "react";
import type { BlockId, ConferencePage } from "~entities/conference";
import type { Section, Talk } from "~entities/talk/model/types";
import { SupportTeaser } from "~features/donations/ui/SupportTeaser";
import { Cover } from "./Cover";
import { OrganizersBlock, SectionsBlock, StagesBlock } from "./Blocks";

/** The main page as visitors see it; the admin sees the same thing while editing */
export function ConferenceView({ page, sections, talks }: { page: ConferencePage; sections: Section[]; talks: Talk[] }) {
  const counts = useMemo(() => {
    const map = new Map<number, number>();
    for (const t of talks) {
      const id = t.sectionId ?? t.section?.id;
      if (id) map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [talks]);
  const bands = useMemo(
    () => sections.map((s) => ({ id: s.id, title: s.title, talks: counts.get(s.id) ?? 0 })),
    [sections, counts]
  );

  const blocks: Record<BlockId, React.ReactNode> = {
    stages: <StagesBlock page={page} />,
    sections: <SectionsBlock sections={sections} counts={counts} />,
    organizers: <OrganizersBlock page={page} />,
    support: <SupportTeaser />,
  };

  return (
    <>
      <Cover page={page} bands={bands} talks={talks} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 flex flex-col gap-16 sm:gap-24 empty:hidden">
        {page.blocks
          .filter((b) => b.visible)
          .map((b) => (
            <div key={b.id} className="empty:hidden">
              {blocks[b.id]}
            </div>
          ))}
      </div>
    </>
  );
}
