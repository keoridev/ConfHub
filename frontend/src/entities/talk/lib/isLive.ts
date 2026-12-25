import { formatBishkekTime } from "~shared/lib/bishkekTime";
import { Talk } from "../model/types";

export const fmtTime = (iso: string | undefined | null): string => {
  if (!iso) return "—";
  
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    console.warn(`[fmtTime] Invalid date string provided: ${iso}`);
    return "—";
  }
  
  return formatBishkekTime(date);
};

export const isLiveNow = (talk: Pick<Talk, "startTime" | "endTime">): boolean => {
  if (!talk.startTime || !talk.endTime) return false;
  
  const now = Date.now();
  const start = Date.parse(talk.startTime);
  const end = Date.parse(talk.endTime);
  
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  
  return now >= start && now <= end;
};