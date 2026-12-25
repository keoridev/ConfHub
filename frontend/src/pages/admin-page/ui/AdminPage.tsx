import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useDonationSummaryQuery } from "~features/donations/api/donationsApi";
import { useRoomsQuery, useSectionsQuery, useTalksQuery } from "~entities/talk/api/queries";
import { TABS, type Tab } from "../model/tabs";
import { AdminNav } from "./AdminNav";
import { DonationsTab } from "./DonationsTab/DonationsTab";
import { OverviewTab } from "./OverviewTab";
import { PageTab } from "./PageTab";
import { RoomsTab } from "./RoomsTab";
import { RulesTab } from "./RulesTab";
import { ScheduleTab } from "./ScheduleTab";
import { SectionsTab } from "./SectionsTab";
import { TalksTab } from "./TalksTab";

export function AdminPage() {
  const [params] = useSearchParams();
  const tab: Tab = TABS.find((t) => t.id === params.get("tab"))?.id ?? "overview";

  const { data: talks = [], isLoading, refetch: refetchTalks } = useTalksQuery(1, "all");
  const { data: allSections = [], refetch: refetchSections } = useSectionsQuery();
  const { data: rooms = [], refetch: refetchRooms } = useRoomsQuery(1);
  const { data: fund } = useDonationSummaryQuery();
  const sections = useMemo(() => [...allSections].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id), [allSections]);

  // Deleting a room or a section changes the talks that stood there
  const refresh = () => Promise.all([refetchTalks(), refetchSections(), refetchRooms()]);
  const badges = {
    talks: talks.filter((t) => t.status === "pending_review").length,
    donations: (fund?.sections ?? []).reduce((n, s) => n + s.pendingCount, 0),
  };

  const content: Record<Tab, React.ReactNode> = {
    overview: <OverviewTab talks={talks} sections={sections} />,
    talks: <TalksTab talks={talks} sections={sections} isLoading={isLoading} />,
    schedule: <ScheduleTab talks={talks} rooms={rooms} sections={sections} />,
    page: <PageTab sections={sections} talks={talks} />,
    rules: <RulesTab />,
    sections: <SectionsTab sections={sections} talks={talks} onChanged={refresh} />,
    rooms: <RoomsTab rooms={rooms} talks={talks} onChanged={refresh} />,
    donations: <DonationsTab />,
  };

  return (
    <div className="max-w-[100rem] mx-auto px-4 sm:px-6 lg:px-8 pb-12 lg:pt-10 text-brand grid grid-cols-1 lg:grid-cols-[15rem_minmax(0,1fr)] gap-x-10 gap-y-4">
      <AdminNav active={tab} badges={badges} />
      <div key={tab} className="min-w-0 space-y-6">
        {content[tab]}
      </div>
    </div>
  );
}

export const adminPageRoute = { element: <AdminPage /> };
