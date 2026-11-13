import { unstable_rethrow } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api/http";
import type { SubResponse } from "@/lib/api/envelope";
import type { MyDashboardResource } from "@/lib/api/resources/dashboard";
import { hasStaffRole } from "@/lib/roles";
import type { UserResource } from "@/lib/auth";

/**
 * How long one home-page section may take. Every section is its own
 * GET /dashboard/me?sections=<name>, all sent in parallel, so the page waits
 * for the slowest section (up to this limit), not for the sum of them.
 */
export const SECTION_TIMEOUT_MS = 8000;

const TIMEOUT_MESSAGE =
  "استغرق تحميل هذا القسم وقتاً أطول من المعتاد. يرجى إعادة المحاولة.";
const UNREACHABLE_MESSAGE =
  "تعذر الوصول إلى خادم الأكاديمية لتحميل هذا القسم. يرجى إعادة المحاولة.";

type Sections = {
  admin: SubResponse | null;
  admin_attendance: { date: string; summary: SubResponse }[] | null;
  admin_bug_reports: SubResponse | null;
  my_workshops: SubResponse | null;
  announcements: SubResponse | null;
  staff_evaluations: SubResponse | null;
  educational_supervisor: MyDashboardResource["educational_supervisor"];
  quran_supervisor: MyDashboardResource["quran_supervisor"];
  quran_teacher: MyDashboardResource["quran_teacher"];
  group_guide: MyDashboardResource["group_guide"];
  sports_officer: MyDashboardResource["sports_officer"];
  parent: MyDashboardResource["parent"];
};

type SectionName = keyof Sections;

/**
 * What a section becomes when its request fails or times out: the failure
 * goes in the slot each dashboard already reads for its main data, so it
 * shows its usual error state with "إعادة المحاولة" (the retry refetches
 * from the browser).
 */
function failedSection<K extends SectionName>(
  name: K,
  sub: SubResponse,
): Sections[K] {
  const byName: { [N in SectionName]: Sections[N] } = {
    admin: sub,
    // The chart shows "couldn't load" instead of seven empty days.
    admin_attendance: [],
    admin_bug_reports: sub,
    my_workshops: sub,
    announcements: sub,
    staff_evaluations: sub,
    educational_supervisor: {
      overview: sub,
      pending_preparations: sub,
      incidents: sub,
    },
    quran_supervisor: {
      overview: sub,
      pending_preparations: sub,
      next_assignments: sub,
      supervisor_notes: sub,
    },
    quran_teacher: { circle: sub },
    group_guide: { group: sub },
    sports_officer: { activities: sub },
    parent: {
      children: sub,
      quran_profiles: {},
      behavior: {},
      session_notes: {},
    },
  };
  return byName[name];
}

function failureOf(err: unknown): SubResponse {
  if (err instanceof ApiError) {
    return { status: err.status, body: { message: err.message } };
  }
  const name = (err as { name?: unknown } | null)?.name;
  if (name === "TimeoutError" || name === "AbortError") {
    return { status: 504, body: { message: TIMEOUT_MESSAGE } };
  }
  return { status: 502, body: { message: UNREACHABLE_MESSAGE } };
}

async function loadSection<K extends SectionName>(
  name: K,
): Promise<Sections[K]> {
  try {
    const data = await apiFetch<Partial<Sections>>(
      `/dashboard/me?sections=${name}`,
      { signal: AbortSignal.timeout(SECTION_TIMEOUT_MS) },
    );
    return (data[name] ?? null) as Sections[K];
  } catch (err) {
    // A 401 makes apiFetch redirect to /login, which works by throwing.
    unstable_rethrow(err);
    console.error(`Dashboard section "${name}" failed:`, err);
    return failedSection(name, failureOf(err));
  }
}

/** The sections GET /dashboard/me would send this account (same rules as the BE). */
function sectionsFor(user: UserResource | null): SectionName[] {
  const permissions = user?.permissions ?? [];
  const roles = user?.roles ?? [];

  if (permissions.includes("dashboard.admin")) {
    return ["admin", "admin_attendance", "admin_bug_reports"];
  }

  const has = (role: string) => roles.includes(role);
  const isSupervisor = has("educational_supervisor") || has("quran_supervisor");
  const applies: [SectionName, boolean][] = [
    ["my_workshops", hasStaffRole(roles)],
    ["announcements", isSupervisor || has("parent")],
    ["staff_evaluations", isSupervisor],
    ["educational_supervisor", has("educational_supervisor")],
    ["quran_supervisor", has("quran_supervisor")],
    ["quran_teacher", has("quran_teacher")],
    ["group_guide", has("group_guide")],
    ["sports_officer", has("sports_officer")],
    ["parent", has("parent")],
  ];
  return applies.filter(([, ok]) => ok).map(([name]) => name);
}

/**
 * The home page's data, one parallel request per section, each with its own
 * timeout. A section that errors or times out comes back as a failed slot;
 * the others are unaffected. Returns the same shape as the single
 * GET /dashboard/me call it replaces.
 */
export async function loadMyDashboard(
  user: UserResource | null,
): Promise<MyDashboardResource> {
  const names = sectionsFor(user);
  const loaded = await Promise.all(names.map((name) => loadSection(name)));
  const sections: Partial<Sections> = Object.fromEntries(
    names.map((name, i) => [name, loaded[i]]),
  );

  const { admin, admin_attendance, admin_bug_reports, ...rest } = sections;

  return {
    ...rest,
    admin: admin
      ? {
          dashboard: admin,
          weekly_attendance: admin_attendance ?? [],
          pending_bug_reports: admin_bug_reports ?? { status: 404, body: null },
        }
      : undefined,
  };
}
