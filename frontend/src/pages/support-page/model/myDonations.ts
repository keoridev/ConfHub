const KEY = "conf_hub_my_donations_v1";
const MAX = 10;

/** Secret tokens of contributions made in this browser, newest first */
export function readMyDonations(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}

export function saveMyDonations(tokens: string[]): string[] {
  const next = [...new Set(tokens)].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode: the contribution still works, it is just not remembered
  }
  return next;
}
