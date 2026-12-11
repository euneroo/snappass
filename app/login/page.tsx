import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { safeNext } from "@/lib/paths";
import { cn } from "@/lib/utils";
import { signInWithGoogle } from "./actions";
import { EmailForm } from "./email-form";

export const metadata: Metadata = { title: "로그인 · 스냅패스" };

const ERRORS: Record<string, string> = {
  google: "Google 로그인을 시작하지 못했어요. 다시 시도해 주세요.",
  callback: "로그인을 마치지 못했어요. 다시 시도해 주세요.",
};

// 로그인·가입 (IA /login, AUTH-01, AUTH-02, AUTH-07)
export default async function LoginPage(props: PageProps<"/login">) {
  const params = await props.searchParams;
  const next = safeNext(params.next);
  const mode = params.mode === "signup" ? "signup" : "login";
  const errorKey = typeof params.error === "string" ? params.error : "";
  const tabHref = (m: string) => `/login?mode=${m}${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}`;

  return (
    <AuthShell>
      <div className="w-full max-w-[26rem]">
        <h1 className="text-[1.6rem] font-bold tracking-[-0.03em]">
          {mode === "signup" ? "스냅패스 가입하기" : "스냅패스 로그인"}
        </h1>
        <p className="mt-2 text-[0.95rem] leading-relaxed text-zinc-600">
          {mode === "signup"
            ? "가입한 뒤 작가와 편집자 중 하나를 고르면 바로 시작할 수 있어요."
            : "로그인하면 하던 화면으로 돌아가요."}
        </p>

        {ERRORS[errorKey] && (
          <p role="alert" className="mt-5 rounded-md bg-red-50 px-3 py-2.5 text-sm text-red-800">
            {ERRORS[errorKey]}
          </p>
        )}

        <form action={signInWithGoogle} className="mt-7">
          <input type="hidden" name="next" value={next} />
          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center gap-2.5 rounded-md border border-zinc-300 bg-white text-[0.95rem] font-semibold text-zinc-900 hover:bg-zinc-50"
          >
            <GoogleMark />
            Google로 계속하기
          </button>
        </form>

        <div className="my-6 flex items-center gap-3 text-xs text-zinc-500">
          <span className="h-px flex-1 bg-zinc-200" />
          또는 이메일로
          <span className="h-px flex-1 bg-zinc-200" />
        </div>

        <div role="tablist" aria-label="로그인 방식" className="mb-5 grid grid-cols-2 rounded-md bg-zinc-200/60 p-1 text-sm">
          {(["login", "signup"] as const).map((m) => (
            <Link
              key={m}
              href={tabHref(m)}
              role="tab"
              aria-selected={mode === m}
              replace
              className={cn(
                "flex h-9 items-center justify-center rounded-[5px] font-medium text-zinc-600",
                mode === m && "bg-white text-zinc-950 shadow-sm",
              )}
            >
              {m === "login" ? "로그인" : "가입"}
            </Link>
          ))}
        </div>

        <EmailForm key={mode} mode={mode} next={next} />
      </div>
    </AuthShell>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="size-5">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
