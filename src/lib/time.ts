import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

/** The UTC instant at which "today" began in the given timezone. */
export function startOfDayInTz(now: Date, tz: string): Date {
  const ymd = formatInTimeZone(now, tz, "yyyy-MM-dd");
  return fromZonedTime(`${ymd}T00:00:00`, tz);
}
