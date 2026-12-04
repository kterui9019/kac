export function addDays(day: string, count: number) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
export function weekStart(day: string) {
  return addDays(day, -((new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7));
}
export function isoWeek(day: string) {
  // The year containing Thursday owns the ISO week; January 4 is always in week 1.
  const monday = weekStart(day);
  const year = addDays(monday, 3).slice(0, 4);
  const first = weekStart(year + "-01-04");
  const number =
    1 + Math.round((Date.parse(monday) - Date.parse(first)) / (7 * 86400000));
  return year + "-W" + String(number).padStart(2, "0");
}
