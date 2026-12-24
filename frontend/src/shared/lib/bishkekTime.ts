// The conference is held in Bishkek, so its times are shown in that zone on any device.
const timeZone = "Asia/Bishkek";

type DateInput = string | number | Date;

/** "09:30", or "09:30:15" with seconds */
export const formatBishkekTime = (value: DateInput, withSeconds = false): string =>
  new Date(value).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds && { second: "2-digit" }),
    timeZone,
  });

/** "10 нояб." */
export const formatBishkekDate = (value: DateInput): string =>
  new Date(value).toLocaleDateString("ru-RU", { day: "2-digit", month: "short", timeZone });
