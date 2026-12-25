import type { Talk } from "~entities/talk/model/types";
import { pathKeys } from "~shared/lib";
import { roomLabel } from "~shared/lib/roomLabel";

const stamp = (iso: string | number) => new Date(iso).toISOString().replace(/[-:]|\.\d+/g, "");
const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** Calendar lines are limited to 75 bytes; longer ones continue after a space */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 74) {
      out += "\r\n ";
      size = 1;
    }
    out += char;
    size += bytes;
  }
  return out;
}

export function talkToIcs(talk: Talk, leadMinutes: number, origin: string): string {
  const url = `${origin}${pathKeys.talk.build(String(talk.id))}`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Conf-Hub//RU",
    "BEGIN:VEVENT",
    `UID:talk-${talk.id}@${new URL(origin).hostname}`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(talk.startTime!)}`,
    `DTEND:${stamp(talk.endTime!)}`,
    `SUMMARY:${escape(talk.title)}`,
    `DESCRIPTION:${escape(`${talk.speakerName}\n${url}`)}`,
    ...(talk.room?.name ? [`LOCATION:${escape(roomLabel(talk.room.name))}`] : []),
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(talk.title)}`,
    `TRIGGER:-PT${leadMinutes}M`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n");
}

export function downloadTalkCalendar(talk: Talk, leadMinutes: number) {
  const url = URL.createObjectURL(
    new Blob([talkToIcs(talk, leadMinutes, window.location.origin)], { type: "text/calendar;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `doklad-${talk.id}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
