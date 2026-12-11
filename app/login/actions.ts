"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/paths";

export type AuthFormState = { error?: string; email?: string; name?: string } | undefined;

// Supabase 오류를 사용자에게 보일 문장으로 바꾼다
function toKorean(message: string, code?: string) {
  if (code === "invalid_credentials" || /invalid login credentials/i.test(message))
    return "이메일 또는 비밀번호가 맞지 않아요.";
  if (code === "user_already_exists" || /already registered/i.test(message)) return "이미 가입된 이메일이에요. 로그인해 주세요.";
  if (code === "weak_password" || /password/i.test(message)) return "비밀번호를 8자 이상으로 정해 주세요.";
  if (code === "over_email_send_rate_limit" || /rate limit/i.test(message))
    return "잠시 뒤에 다시 시도해 주세요. 요청이 너무 많았어요.";
  if (code === "email_address_invalid" || /email/i.test(message)) return "이메일 주소를 다시 확인해 주세요.";
  return "로그인하지 못했어요. 잠시 뒤에 다시 시도해 주세요.";
}

const loginSchema = z.object({
  email: z.email("이메일 주소를 다시 확인해 주세요.").trim(),
  password: z.string().min(1, "비밀번호를 입력해 주세요."),
});

// 이메일 로그인 (AUTH-01)
export async function signIn(_: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const next = safeNext(formData.get("next"));
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: toKorean(error.message, error.code), email };

  redirect(next);
}

const signupSchema = z.object({
  name: z.string().trim().min(1, "이름 또는 활동명을 적어 주세요.").max(40, "이름은 40자까지 적을 수 있어요."),
  email: z.email("이메일 주소를 다시 확인해 주세요.").trim(),
  password: z.string().min(8, "비밀번호를 8자 이상으로 정해 주세요.").max(72, "비밀번호는 72자까지 쓸 수 있어요."),
});

// 이메일 가입 (AUTH-01). 이메일 확인을 꺼 두어 가입하면 바로 로그인되고 역할 선택으로 간다 (AUTH-06)
export async function signUp(_: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const next = safeNext(formData.get("next"));
  const raw = { name: formData.get("name"), email: formData.get("email"), password: formData.get("password") };
  const keep = { email: String(raw.email ?? ""), name: String(raw.name ?? "") };
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message, ...keep };

  const supabase = await createClient();
  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.name },
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) return { error: toKorean(error.message, error.code), ...keep };
  // 이미 가입된 이메일이면 Supabase는 오류 대신 빈 identities를 돌려준다
  if (data.user && data.user.identities?.length === 0) {
    return { error: "이미 가입된 이메일이에요. 로그인해 주세요.", ...keep };
  }
  if (!data.session) {
    return { error: "가입 확인 메일을 보냈어요. 메일의 링크를 누르면 로그인돼요.", ...keep };
  }

  redirect(`/onboarding?next=${encodeURIComponent(next)}`);
}

// Google 로그인 (AUTH-02). Google 화면으로 보냈다가 /auth/callback으로 돌아온다
export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(formData.get("next"));
  const supabase = await createClient();
  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) {
    redirect(`/login?error=google&next=${encodeURIComponent(next)}`);
  }
  redirect(data.url);
}

// 로그아웃 (AUTH-05)
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
