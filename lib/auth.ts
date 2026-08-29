export interface UserResource {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  is_active: boolean;
  roles?: Array<Record<string, unknown>>;
  permissions?: Array<unknown>;
  created_at?: string | null;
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
  const envUrl = process.env.BASE_URL || process.env.NEXT_PUBLIC_BASE_URL || "https://academy-api.rowwadhimam.org";
  const trimmed = envUrl.replace(/\/+$/, "");
  // Ensure /api/v1 is appended if not present
  if (!trimmed.includes("/api/v1")) {
    return `${trimmed}/api/v1`;
  }
  return trimmed;
}
