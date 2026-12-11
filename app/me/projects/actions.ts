"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { friendly } from "@/lib/errors";

export type ActionResult = { ok?: boolean; error?: string; contractId?: string | null };

const uuid = z.uuid();

// 마감·취소·삭제 (PRJ-11, PRJ-12). 본인 확인과 상태 확인은 DB 함수가 한다
export async function ownerAction(kind: "close" | "cancel" | "delete", projectId: string): Promise<ActionResult> {
  const me = await requireMe("/me/projects");
  if (me.role !== "client") return { error: "작가만 할 수 있어요." };
  if (!uuid.safeParse(projectId).success) return { error: "프로젝트를 찾을 수 없어요." };

  const fn = { close: "close_project", cancel: "cancel_project", delete: "delete_project" }[kind];
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, { p_project_id: projectId });
  if (error) return { error: friendly(error.message) };

  revalidatePath("/", "layout");
  return { ok: true };
}

// 지원자 거절 (APP-11)
export async function rejectApplication(applicationId: string): Promise<ActionResult> {
  const me = await requireMe("/me/projects");
  if (me.role !== "client") return { error: "작가만 할 수 있어요." };
  if (!uuid.safeParse(applicationId).success) return { error: "지원서를 찾을 수 없어요." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_application", { p_application_id: applicationId });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

// 지원자 수락 (APP-12~15). "조건 그대로"인지는 accept_application이 판단한다
const acceptSchema = z.object({
  amount: z.number().int().min(1, "합의 금액을 적어 주세요."),
  days: z.number().int().min(1, "작업일은 1일 이상이어야 해요.").max(365),
});

export async function acceptApplication(applicationId: string, amount: number, days: number): Promise<ActionResult> {
  const me = await requireMe("/me/projects");
  if (me.role !== "client") return { error: "작가만 할 수 있어요." };
  if (!uuid.safeParse(applicationId).success) return { error: "지원서를 찾을 수 없어요." };
  const parsed = acceptSchema.safeParse({ amount, days });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_application", {
    p_application_id: applicationId,
    p_amount: parsed.data.amount,
    p_days: parsed.data.days,
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: true, contractId: (data as string | null) ?? null };
}
