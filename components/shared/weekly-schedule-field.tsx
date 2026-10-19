"use client";

import { Input } from "@/components/ui/input";
import {
  dayOfWeekLabels,
  weekDays,
  type DayOfWeek,
  type WeeklyMeeting,
} from "@/lib/schedule";
import { cn } from "@/lib/utils";

export interface WeeklyScheduleFieldProps {
  value: WeeklyMeeting[];
  onChange: (value: WeeklyMeeting[]) => void;
  invalid?: boolean;
  idPrefix: string;
}

/**
 * Pick the days a group/circle meets on, each with its own (optional)
 * time. Kept in week order (Saturday first), matching the BE's
 * WeeklySchedule::normalize().
 */
export function WeeklyScheduleField({
  value,
  onChange,
  invalid,
  idPrefix,
}: WeeklyScheduleFieldProps) {
  const byDay = new Map(value.map((m) => [m.day, m]));

  function toggle(day: DayOfWeek) {
    const next = byDay.has(day)
      ? value.filter((m) => m.day !== day)
      : [...value, { day, time: null }];
    onChange(
      next.sort((a, b) => weekDays.indexOf(a.day) - weekDays.indexOf(b.day)),
    );
  }

  function setTime(day: DayOfWeek, time: string) {
    onChange(value.map((m) => (m.day === day ? { ...m, time: time || null } : m)));
  }

  return (
    <div className="space-y-2">
      <div
        className={cn(
          "flex flex-wrap gap-1.5",
          invalid && "rounded-md ring-1 ring-destructive",
        )}
      >
        {weekDays.map((day) => {
          const selected = byDay.has(day);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(day)}
              className={cn(
                "rounded-full border px-3 py-1 text-sm transition-colors",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background hover:bg-muted",
              )}
            >
              {dayOfWeekLabels[day]}
            </button>
          );
        })}
      </div>
      {value.length > 0 ? (
        <div className="space-y-1.5 rounded-md border px-3 py-2">
          {value.map((m) => (
            <div key={m.day} className="flex items-center gap-3">
              <label
                htmlFor={`${idPrefix}-${m.day}`}
                className="w-20 shrink-0 text-sm"
              >
                {dayOfWeekLabels[m.day]}
              </label>
              <Input
                id={`${idPrefix}-${m.day}`}
                type="time"
                value={m.time ?? ""}
                onChange={(e) => setTime(m.day, e.target.value)}
                className="h-8"
              />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
