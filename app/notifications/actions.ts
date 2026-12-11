"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { safeNext } from "@/lib/paths";
import { createClient } from "@/lib/supabase/server";

// 알림을 누르면 읽음 처리하고 관련 화면으로 (NTF-03). RLS가 본인 알림만 바꾸게 한다
export async function openNotification(id: string) {
  await requireMe("/notifications");
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .is("read_at", null)
    .select("link")
    .maybeSingle();
  let link = data?.link;
  if (!link) {
    const { data: n } = await supabase.from("notifications").select("link").eq("id", id).maybeSingle();
    link = n?.link;
  }
  revalidatePath("/", "layout");
  redirect(safeNext(link, "/notifications"));
}

// 모두 읽음 (NTF-05)
export async function markAllRead() {
  await requireMe("/notifications");
  const supabase = await createClient();
  await supabase.rpc("mark_all_notifications_read");
  revalidatePath("/", "layout");
}
