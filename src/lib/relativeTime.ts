const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

const UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", YEAR],
  ["month", MONTH],
  ["week", WEEK],
  ["day", DAY],
  ["hour", HOUR],
  ["minute", MINUTE],
];

/** "2 hours ago", "yesterday", "now": the largest whole unit between the two times. */
export function formatRelativeTime(
  date: Date,
  now: Date,
  locale?: string,
): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const elapsed = date.getTime() - now.getTime();
  for (const [unit, length] of UNITS) {
    if (Math.abs(elapsed) >= length) {
      return format.format(Math.round(elapsed / length), unit);
    }
  }
  return format.format(0, "second");
}
