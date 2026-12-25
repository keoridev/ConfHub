/** The server's own words when it gave them */
export function apiError(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: { error?: string | { message?: string } } } })?.response?.data?.error;
  return (typeof data === "string" ? data : data?.message) || fallback;
}
