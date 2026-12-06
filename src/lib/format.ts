const dayMonth = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** "2026-12-04" -> "4 Dec". Deterministic, so server and client agree. */
export function formatDay(iso: string): string {
  return dayMonth.format(new Date(iso));
}

/** Today as YYYY-MM-DD in the viewer's local time zone. Call from events, not during render. */
export function todayISO(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** "2026-12-04" -> "Fri 4 Dec" */
const withWeekday = new Intl.DateTimeFormat("en-AU", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
export function formatDayLong(iso: string): string {
  return withWeekday.format(new Date(iso));
}
