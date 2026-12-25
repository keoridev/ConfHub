import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import type { Talk } from "~entities/talk/model/types";
import { timedTalk, type TimedTalk } from "~widgets/schedule/model/timed";

type ProgramView = "feed" | "grid";
type Param = "q" | "section" | "room" | "day" | "view" | "mine";

const sectionOf = (t: Talk) => String(t.sectionId ?? t.section?.id ?? "");

/** Filters live in the address, so a filtered programme can be sent as a link and survives "Back" */
export function useProgram(talks: Talk[], reminders: Map<number, number>) {
  const [params, setParams] = useSearchParams();
  const get = (name: Param) => params.get(name) ?? "";
  const set = (name: Param, value: string) =>
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true, preventScrollReset: true }
    );
  const reset = () =>
    setParams(get("view") ? { view: get("view") } : {}, { replace: true, preventScrollReset: true });

  const q = get("q").trim().toLowerCase();
  const section = get("section");
  const room = get("room");
  const day = get("day");
  const mine = get("mine") === "1";

  const lists = useMemo(() => {
    const byText = talks.filter((t) => {
      if (room && t.room?.name !== room) return false;
      if (mine && !reminders.has(t.id)) return false;
      if (!q) return true;
      const text = [t.title, t.speakerName, t.abstract, t.supervisor, t.university, t.gradeOrGroup, ...(t.tags ?? [])];
      return text.some((part) => part?.toLowerCase().includes(q));
    });

    const sectionCounts = new Map<string, number>();
    for (const t of byText) sectionCounts.set(sectionOf(t), (sectionCounts.get(sectionOf(t)) ?? 0) + 1);

    const timed: TimedTalk[] = [];
    const untimed: Talk[] = [];
    for (const talk of byText) {
      if (section && sectionOf(talk) !== section) continue;
      const placed = timedTalk(talk);
      if (placed) timed.push(placed);
      else untimed.push(talk);
    }
    timed.sort(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        a.start - b.start ||
        Number(b.talk.isKeynote ?? false) - Number(a.talk.isKeynote ?? false) ||
        (a.talk.room?.name ?? "").localeCompare(b.talk.room?.name ?? "")
    );

    const days = new Map<string, number>();
    for (const t of timed) days.set(t.day, (days.get(t.day) ?? 0) + 1);

    return {
      sectionCounts,
      total: byText.length,
      days: [...days.entries()].map(([date, count]) => ({ date, count })),
      timed: day ? timed.filter((t) => t.day === day) : timed,
      untimed: day ? [] : untimed,
    };
  }, [talks, reminders, q, section, room, day, mine]);

  return {
    ...lists,
    q: get("q"),
    section,
    room,
    day,
    mine,
    view: (get("view") === "grid" ? "grid" : "feed") as ProgramView,
    isFiltered: Boolean(q || section || room || day || mine),
    set,
    reset,
  };
}
