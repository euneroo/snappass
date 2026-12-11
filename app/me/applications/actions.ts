"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { friendly } from "@/lib/errors";

// 바뀐 조건에 동의·거부 (APP-15, APP-16, RFP 8.2). 동의하면 계약서가 만들어지고, 거부하면 다시 모집 중이 된다
export async function respondToOffer(applicationId: string, agree: boolean): Promise<{ error?: string; contractId?: string | null }> {
  const me = await requireMe("/me/applications");
  if (me.role !== "editor") return { error: "편집자만 할 수 있어요." };
  if (!z.uuid().safeParse(applicationId).success) return { error: "지원서를 찾을 수 없어요." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("respond_to_offer", { p_application_id: applicationId, p_agree: agree });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { contractId: (data as string | null) ?? null };
}
