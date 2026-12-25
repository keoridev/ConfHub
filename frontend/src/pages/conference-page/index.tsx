import { useConferencePage } from "~entities/conference";
import { useSectionsQuery, useTalksQuery } from "~entities/talk/api/queries";
import { ConferenceView } from "~widgets/conference-view";

export function ConferencePage() {
  const { page, isLoading } = useConferencePage();
  const { data: sections = [] } = useSectionsQuery();
  const { data: talks = [] } = useTalksQuery();

  // Another conference's name must not flash before the real one
  if (isLoading) return <div className="min-h-[80vh] bg-brand-deep" />;
  return <ConferenceView page={page} sections={sections} talks={talks} />;
}

export const conferencePageRoute = { element: <ConferencePage /> };
