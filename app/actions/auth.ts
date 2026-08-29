"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getApiBaseUrl, type LoginResponse, type UserResource } from "@/lib/auth";

export interface ActionResponse {
  success: boolean;
  message?: string;
  errors?: Record<string, string[]>;
  user?: UserResource;
}

export async function loginAction(
  prevState: ActionResponse | null,
  formData: FormData,
): Promise<ActionResponse> {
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

    // Set auth_token cookie
    cookieStore.set("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    // Set user_data cookie (accessible on client for display)
    cookieStore.set("user_data", JSON.stringify(user), {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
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

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete("auth_token");
  cookieStore.delete("token");
  cookieStore.delete("user_data");
  redirect("/login");
}

export async function getCurrentUser(): Promise<UserResource | null> {
  try {
    const cookieStore = await cookies();
    const userCookie = cookieStore.get("user_data")?.value;
    if (!userCookie) return null;
    return JSON.parse(userCookie) as UserResource;
  } catch {
    return null;
  }
}
