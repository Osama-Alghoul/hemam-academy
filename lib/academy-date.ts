// The academy's own timezone. The BE runs in UTC but checks "today" in this
// zone too (StoreAttendanceRequest::LOCAL_TIMEZONE).
export const ACADEMY_TIMEZONE = "Asia/Hebron";

/**
 * Today's date as YYYY-MM-DD in the academy's timezone. Unlike
 * `new Date().toISOString()`, which gives the UTC date and is a day behind
 * for the first hours after midnight.
 */
export function academyTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ACADEMY_TIMEZONE,
  }).format(new Date());
}
