/** Conference dates shown on the main page, Bishkek time */
export const CONFERENCE_START = "2026-11-10T09:00:00+06:00";
export const CONFERENCE_END = "2026-11-19T00:00:00+06:00";
export const SUBMISSION_END = "2026-11-10T00:00:00+06:00";

export const isPast = (iso: string, now = Date.now()) => now >= Date.parse(iso);
