import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { requireMe } from "@/lib/auth";
import { safeNext } from "@/lib/paths";
import { RoleForm } from "./role-form";

export const metadata: Metadata = { title: "역할 선택 · 스냅패스" };

// 역할 선택 (IA /onboarding, AUTH-06)
export default async function OnboardingPage(props: PageProps<"/onboarding">) {
  const params = await props.searchParams;
  const next = safeNext(params.next);
  const me = await requireMe(`/onboarding?next=${encodeURIComponent(next)}`);
  if (me.role) redirect(next === "/" ? "/me" : next);

  return (
    <AuthShell>
      <div className="w-full max-w-[40rem]">
        <p className="text-sm font-semibold text-brand">{me.name}님, 반가워요</p>
        <h1 className="mt-2 text-[1.6rem] font-bold tracking-[-0.03em]">스냅패스에서 무엇을 하실 건가요?</h1>
        <p className="mt-2 text-[0.95rem] leading-relaxed text-zinc-600">
          한 계정에 역할은 하나예요. <strong className="font-semibold text-zinc-900">나중에 바꿀 수 없으니</strong>{" "}
          두 가지가 모두 필요하면 다른 이메일로 계정을 하나 더 만들어 주세요.
        </p>
        <RoleForm next={next} />
      </div>
    </AuthShell>
  );
}
