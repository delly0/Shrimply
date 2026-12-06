const dayMonth = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** "2026-12-04" -> "4 Dec". Deterministic, so server and client agree. */
export function formatDay(iso: string): string {
  return dayMonth.format(new Date(iso));
}
