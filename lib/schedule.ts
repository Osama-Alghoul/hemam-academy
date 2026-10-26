export type DayOfWeek =
  | "saturday"
  | "sunday"
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday";

const WEEKDAY_INDEX: Record<DayOfWeek, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export const dayOfWeekLabels: Record<DayOfWeek, string> = {
  saturday: "السبت",
  sunday: "الأحد",
  monday: "الإثنين",
  tuesday: "الثلاثاء",
  wednesday: "الأربعاء",
  thursday: "الخميس",
  friday: "الجمعة",
};

/** YYYY-MM-DD of the next occurrence of `day` - today if today already is
 * that weekday, matching the same convention as the memorization-record
 * dialog's next-assignment due-date default. */
export function nextOccurrenceOfWeekday(day: DayOfWeek): string {
  const target = WEEKDAY_INDEX[day];
  const now = new Date();
  const diff = (target - now.getDay() + 7) % 7;
  const next = new Date(now);
  next.setDate(now.getDate() + diff);
  return next.toISOString().slice(0, 10);
}

/** Week order used everywhere in the UI, starting Saturday as the academy does. */
export const weekDays: DayOfWeek[] = [
  "saturday",
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
];

/** One weekly meeting of a group/circle. */
export interface WeeklyMeeting {
  day: DayOfWeek;
  time: string | null;
}

/**
 * A group's/circle's weekly meetings, falling back to the single
 * default_day_of_week/default_time for payloads from before `schedule`.
 */
export function meetingsOf(entity: {
  schedule?: WeeklyMeeting[] | null;
  default_day_of_week?: string | null;
  default_time?: string | null;
}): WeeklyMeeting[] {
  if (entity.schedule && entity.schedule.length > 0) {
    return entity.schedule;
  }
  if (entity.default_day_of_week && entity.default_day_of_week in WEEKDAY_INDEX) {
    return [
      {
        day: entity.default_day_of_week as DayOfWeek,
        time: entity.default_time ?? null,
      },
    ];
  }
  return [];
}

/** "السبت 17:30، الخميس 16:00", or null when there are no meetings. */
export function formatSchedule(meetings: WeeklyMeeting[]): string | null {
  if (meetings.length === 0) {
    return null;
  }
  return meetings
    .map((m) => `${dayOfWeekLabels[m.day]}${m.time ? ` ${m.time}` : ""}`)
    .join("، ");
}

/** YYYY-MM-DD of the nearest upcoming meeting day (today counts), or null. */
export function nextMeetingDate(meetings: WeeklyMeeting[]): string | null {
  const dates = meetings.map((m) => nextOccurrenceOfWeekday(m.day)).sort();
  return dates[0] ?? null;
}

/** "الأحد 25/10/2026" for a YYYY-MM-DD date, e.g. the day a meeting was held. */
export function formatMeetingDay(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) {
    return date;
  }
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const name = (Object.keys(WEEKDAY_INDEX) as DayOfWeek[]).find(
    (d) => WEEKDAY_INDEX[d] === weekday,
  );
  return `${name ? `${dayOfWeekLabels[name]} ` : ""}${day}/${month}/${year}`;
}
