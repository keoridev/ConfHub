export {
  formatBishkekTime as fmt,
  formatBishkekDate as fmtDate,
} from "~shared/lib/bishkekTime";

export function formatTalkWord(count: number): string {
  if (count % 10 === 1 && count % 100 !== 11) return "доклад";
  if (count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 10 || count % 100 >= 20)) return "доклада";
  return "докладов";
}
