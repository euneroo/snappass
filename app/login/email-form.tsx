"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, signUp } from "./actions";

// 이메일 로그인·가입 폼. 오류가 나면 입력한 이메일과 이름은 남겨 둔다
export function EmailForm({ mode, next }: { mode: "login" | "signup"; next: string }) {
  const [state, action, pending] = useActionState(mode === "signup" ? signUp : signIn, undefined);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />

      {mode === "signup" && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">이름 또는 활동명</Label>
          <Input id="name" name="name" autoComplete="name" defaultValue={state?.name} className="h-11 rounded-[4px] bg-white" required />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">이메일</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          defaultValue={state?.email}
          className="h-11 rounded-[4px] bg-white"
          required
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">비밀번호</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          className="h-11 rounded-[4px] bg-white"
          required
        />
        {mode === "signup" && <p className="text-xs text-zinc-500">8자 이상</p>}
      </div>

      {state?.error && (
        <p role="alert" aria-live="polite" className="rounded-[4px] bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 h-11 rounded-[4px] bg-ink text-sm font-medium text-white transition-colors duration-300 hover:bg-[#393c41] disabled:opacity-60"
      >
        {pending ? "확인하는 중…" : mode === "signup" ? "가입하기" : "로그인"}
      </button>
    </form>
  );
}
