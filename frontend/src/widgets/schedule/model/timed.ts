import { toLocalDayMinutes } from "~entities/conference";
import type { Talk } from "~entities/talk/model/types";

export interface TimedTalk {
  talk: Talk;
  day: string;
  /** Minutes since local midnight */
  start: number;
  end: number;
}

/** Null for a talk that has no time yet */
export function timedTalk(talk: Talk): TimedTalk | null {
  if (!talk.startTime || !talk.endTime) return null;
  const { day, minutes: start } = toLocalDayMinutes(talk.startTime);
  return { talk, day, start, end: start + Math.round((Date.parse(talk.endTime) - Date.parse(talk.startTime)) / 60000) };
}
