"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireMe } from "@/lib/auth";
import { safeNext } from "@/lib/paths";

export type RoleFormState = { error?: string } | undefined;

// 역할 선택 (AUTH-06). 한 번만 정할 수 있고, 역할별 프로필 행도 함께 만든다 (DB 함수 set_my_role)
export async function chooseRole(_: RoleFormState, formData: FormData): Promise<RoleFormState> {
  const role = formData.get("role");
  const next = safeNext(formData.get("next"), "/me");
  if (role !== "client" && role !== "editor") return { error: "작가와 편집자 중 하나를 골라 주세요." };

  await requireMe("/onboarding");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_my_role", { p_role: role });
  if (error) return { error: error.message };

  // 처음 가입한 사람은 프로필부터 채우게 하고, 하던 일이 있으면 그리로 돌려보낸다
  redirect(next === "/" ? "/me?welcome=1" : next);
}
