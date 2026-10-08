export interface UserResource {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  // Drives the male/female separation (see lib/gender.ts). Null for
  // super_admin and parent accounts; optional because older `user_data`
  // cookies predate the field.
  gender?: "male" | "female" | null;
  avatar: string | null;
  is_active: boolean;
  // Confirmed live (spec mistypes these as `object`/untyped array):
  // both are plain string arrays, e.g. roles: ["super_admin"],
  // permissions: ["system.admin", "users.manage", ...].
  roles: string[];
  permissions: string[];
  // The circle/group this user leads (teacher/group_guide), if any - or,
  // for a student-role user, `student_profile` carries their *own*
  // circle/group (a student doesn't lead one). Optional: UserResource is
  // shared by every endpoint that serializes a user (login, nested
  // teacher/recorder/prepared_by fields, etc.), and older cached session
  // data (the `user_data` cookie) predates these fields.
  quran_circle_name?: string | null;
  quran_circle?: {
    id: number;
    name: string;
    quran_path?: string;
    academic_term_id?: number;
  } | null;
  group_name?: string | null;
  group?: {
    id: number;
    name: string;
    gender?: string;
    academic_term_id?: number;
  } | null;
  student_profile?: {
    id: number;
    full_name: string;
    quran_path: string;
    educational_stage: string;
    quran_circle_id: number | null;
    quran_circle_name: string | null;
    group_id: number | null;
    group_name: string | null;
  } | null;
  created_at: string | null;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data: {
    token_type: string;
    access_token: string;
    user: UserResource;
  } | null;
  errors?: Record<string, string[]>;
  meta?: string;
}

export function getApiBaseUrl(): string {
  const envUrl =
    process.env.BASE_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    "https://academy-api.rowwadhimam.org";
  const trimmed = envUrl.replace(/\/+$/, "");
  // Ensure /api/v1 is appended if not present
  if (!trimmed.includes("/api/v1")) {
    return `${trimmed}/api/v1`;
  }
  return trimmed;
}
