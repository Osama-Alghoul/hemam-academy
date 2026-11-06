"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Megaphone } from "lucide-react";
import {
  listAnnouncements,
  type AnnouncementResource,
} from "@/lib/api/resources/announcements";
import { SafeHtml } from "@/components/shared/safe-html";
import { Button } from "@/components/ui/button";

const AUTO_ADVANCE_MS = 7000;

/**
 * Shown on the parent/supervisor dashboards ("main page" per the feature
 * ask) - fetches the non-expired announcements the viewer can see
 * (GET /announcements already scopes this server-side by permission) and
 * cycles through them. Renders nothing when there are none, so it never
 * leaves an empty placeholder on a dashboard that happens to have no live
 * announcements.
 */
export function AnnouncementsCarousel({
  initial,
}: {
  /** Already fetched by the page (GET /dashboard/me); skips the fetch. */
  initial?: AnnouncementResource[];
} = {}) {
  const [announcements, setAnnouncements] = useState<AnnouncementResource[]>(
    initial ?? [],
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (initial) {
      return;
    }
    listAnnouncements({ per_page: 20 })
      .then((r) => setAnnouncements(r.items))
      .catch(() => setAnnouncements([]));
  }, [initial]);

  useEffect(() => {
    if (paused || announcements.length < 2) {
      return;
    }
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % announcements.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [paused, announcements.length]);

  if (announcements.length === 0) {
    return null;
  }

  const current = announcements[index];

  function goTo(nextIndex: number) {
    setIndex((nextIndex + announcements.length) % announcements.length);
  }

  return (
    <div
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex items-center gap-2 border-b border-border px-5 py-3">
        <Megaphone className="size-4 text-primary" />
        <h3 className="text-sm font-bold text-foreground">إعلانات</h3>
      </div>

      <div className="relative">
        {current.image_url ? (
          <img
            src={current.image_url}
            alt={current.title}
            className="h-48 w-full object-cover sm:h-64"
          />
        ) : null}

        <div className="space-y-2 p-5">
          <h4 className="text-lg font-bold text-foreground">{current.title}</h4>
          <SafeHtml
            html={current.description}
            className="max-h-48 overflow-y-auto text-sm leading-relaxed text-muted-foreground [&_ul]:list-disc [&_ul]:pr-5 [&_ol]:list-decimal [&_ol]:pr-5"
          />
          {current.created_by_user?.name ? (
            <p className="pt-2 text-xs font-medium text-muted-foreground">
              - {current.created_by_user.name}
            </p>
          ) : null}
        </div>

        {announcements.length > 1 ? (
          <div className="flex items-center justify-between gap-2 border-t border-border px-5 py-3">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="الإعلان السابق"
              onClick={() => goTo(index - 1)}
            >
              <ChevronRight className="size-4" />
            </Button>
            <div className="flex items-center gap-1.5">
              {announcements.map((a, i) => (
                <button
                  key={a.id}
                  type="button"
                  aria-label={`الإعلان ${i + 1}`}
                  onClick={() => goTo(i)}
                  className={`size-1.5 rounded-full transition-colors ${
                    i === index ? "bg-primary" : "bg-muted-foreground/30"
                  }`}
                />
              ))}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="الإعلان التالي"
              onClick={() => goTo(index + 1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
