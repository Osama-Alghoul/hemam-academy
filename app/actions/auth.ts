"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  getApiBaseUrl,
  type LoginResponse,
  type UserResource,
} from "@/lib/auth";
import { performAction } from "@/lib/api/http";
import {
  ACADEMY_TOKEN_COOKIE,
  ACADEMY_USER_COOKIE,
  SITE_TOKEN_COOKIE,
  expiredCookieOptions,
  sessionCookieOptions,
} from "@/lib/session-cookies";
import { exchangeForSiteToken, revokeSiteToken } from "@/lib/site-sso";

export interface ActionResponse {
  success: boolean;
  message?: string;
  errors?: Record<string, string[]>;
  user?: UserResource;
}

export async function loginAction(formData: FormData): Promise<ActionResponse> {
  const email = formData.get("email")?.toString().trim();
  const password = formData.get("password")?.toString();
  const redirectTo = formData.get("redirectTo")?.toString() || "/";

  if (!email || !password) {
    return {
      success: false,
      message: "يرجى ملء جميع الحقول المطلوبة.",
      errors: {
        ...(!email ? { email: ["البريد الإلكتروني مطلوب."] } : {}),
        ...(!password ? { password: ["كلمة المرور مطلوبة."] } : {}),
      },
    };
  }

  try {
    const apiUrl = `${getApiBaseUrl()}/auth/login`;

    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });

    const data: LoginResponse = await res.json();

    if (!res.ok || !data.success || !data.data?.access_token) {
      return {
        success: false,
        message: data.message || "فشل تسجيل الدخول. يرجى التحقق من بياناتك.",
        errors: data.errors,
      };
    }

    const token = data.data.access_token;
    const user = data.data.user;

    const cookieStore = await cookies();
    cookieStore.set(
      ACADEMY_TOKEN_COOKIE,
      token,
      sessionCookieOptions({ httpOnly: true }),
    );
    // Readable by the client, for display
    cookieStore.set(
      ACADEMY_USER_COOKIE,
      JSON.stringify(user),
      sessionCookieOptions({ httpOnly: false }),
    );

    // Cross-site login: a linked account is signed into the public site's
    // admin panel too. An unlinked one leaves any site session as it is.
    const siteToken = await exchangeForSiteToken(token);
    if (siteToken) {
      cookieStore.set(
        SITE_TOKEN_COOKIE,
        siteToken,
        sessionCookieOptions({ httpOnly: true }),
      );
    }
  } catch (err: unknown) {
    console.error("Login action error:", err);
    return {
      success: false,
      message: "حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى.",
    };
  }

  // Redirect to original page or home
  redirect(redirectTo.startsWith("/") ? redirectTo : "/");
}

/** Signs out of the academy and, with SSO on, of the public site too. */
export async function logoutAction() {
  const cookieStore = await cookies();
  const siteToken = cookieStore.get(SITE_TOKEN_COOKIE)?.value;
  if (siteToken) {
    await revokeSiteToken(siteToken);
    cookieStore.set(SITE_TOKEN_COOKIE, "", expiredCookieOptions());
  }
  cookieStore.set(ACADEMY_TOKEN_COOKIE, "", expiredCookieOptions());
  cookieStore.set(ACADEMY_USER_COOKIE, "", expiredCookieOptions());
  cookieStore.delete("token");
  redirect("/login");
}

export async function getCurrentUser(): Promise<UserResource | null> {
  try {
    const cookieStore = await cookies();
    const userCookie = cookieStore.get(ACADEMY_USER_COOKIE)?.value;
    if (!userCookie) {
      return null;
    }
    return JSON.parse(userCookie) as UserResource;
  } catch {
    return null;
  }
}

export interface RegisterInput {
  name: string;
  email: string;
  phone?: string | null;
  password: string;
  password_confirmation: string;
}

/** Registers a new account and, like loginAction, logs the user straight in. */
export async function registerAction(
  input: RegisterInput,
): Promise<ActionResponse> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/register`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      cache: "no-store",
    });

    const data: LoginResponse = await res.json();

    if (!res.ok || !data.success || !data.data?.access_token) {
      return {
        success: false,
        message: data.message || "فشل إنشاء الحساب. يرجى التحقق من بياناتك.",
        errors: data.errors,
      };
    }

    const cookieStore = await cookies();
    cookieStore.set(
      ACADEMY_TOKEN_COOKIE,
      data.data.access_token,
      sessionCookieOptions({ httpOnly: true }),
    );
    cookieStore.set(
      ACADEMY_USER_COOKIE,
      JSON.stringify(data.data.user),
      sessionCookieOptions({ httpOnly: false }),
    );

    return { success: true, message: data.message, user: data.data.user };
  } catch (err: unknown) {
    console.error("Register action error:", err);
    return {
      success: false,
      message: "حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى.",
    };
  }
}

export async function forgotPasswordAction(email: string) {
  return performAction("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function verifyResetCodeAction(email: string, token: string) {
  return performAction("/auth/verify-reset-code", {
    method: "POST",
    body: JSON.stringify({ email, token }),
  });
}

export interface ResetPasswordInput {
  email: string;
  token: string;
  password: string;
  password_confirmation: string;
}

export async function resetPasswordAction(input: ResetPasswordInput) {
  return performAction("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
