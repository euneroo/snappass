"use server";

import { revalidatePath } from "next/cache";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// 사진 파일은 브라우저가 Storage의 내 폴더에 바로 올린다 (Storage 정책이 본인 폴더만 허용).
// 여기서는 올린 파일의 경로가 내 폴더인지 다시 확인하고, DB에 주소를 저장하고, 예전 파일을 지운다.

export type MediaResult = { ok?: boolean; error?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_PATH = /^[0-9a-f-]{36}\/[\w.-]+\.(jpg|jpeg|png|webp)$/i;

function pathFromPublicUrl(url: string | null, bucket: string) {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const i = url.indexOf(marker);
  // 주소 끝의 ?v=… (캐시 무효화 표시)는 파일 경로가 아니다
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length).split("?")[0]);
}

// 프로필 사진 (PRF-04)
export async function saveAvatar(path: string): Promise<MediaResult> {
  const me = await requireMe("/me");
  if (!SAFE_PATH.test(path) || !path.startsWith(`${me.id}/`)) return { error: "올린 파일을 확인하지 못했어요. 다시 올려 주세요." };
  const supabase = await createClient();
  const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
  const old = pathFromPublicUrl(me.avatarUrl, "avatars");
  const { error } = await supabase.from("profiles").update({ avatar_url: pub.publicUrl }).eq("id", me.id);
  if (error) return { error: "프로필 사진을 저장하지 못했어요. 잠시 후 다시 해 주세요." };
  if (old && old !== path && old.startsWith(`${me.id}/`)) await supabase.storage.from("avatars").remove([old]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeAvatar(): Promise<MediaResult> {
  const me = await requireMe("/me");
  const supabase = await createClient();
  const old = pathFromPublicUrl(me.avatarUrl, "avatars");
  const { error } = await supabase.from("profiles").update({ avatar_url: null }).eq("id", me.id);
  if (error) return { error: "프로필 사진을 지우지 못했어요." };
  if (old?.startsWith(`${me.id}/`)) await supabase.storage.from("avatars").remove([old]);
  revalidatePath("/", "layout");
  return { ok: true };
}

// 표준 원본 보정본 (CMP-02). 같은 원본에 다시 올리면 교체한다
export async function saveSampleEdit(samplePhotoId: string, path: string): Promise<MediaResult> {
  const me = await requireMe("/me");
  if (me.role !== "editor") return { error: "보정본은 편집자만 올릴 수 있어요." };
  if (!UUID.test(samplePhotoId) || !SAFE_PATH.test(path) || !path.startsWith(`${me.id}/`)) {
    return { error: "올린 파일을 확인하지 못했어요. 다시 올려 주세요." };
  }
  const supabase = await createClient();
  const { data: pub } = supabase.storage.from("sample-edits").getPublicUrl(path);
  const { data: existing } = await supabase
    .from("sample_edits")
    .select("id, image_url")
    .eq("sample_photo_id", samplePhotoId)
    .eq("editor_id", me.id)
    .maybeSingle();

  const { error } = existing
    ? await supabase.from("sample_edits").update({ image_url: pub.publicUrl }).eq("id", existing.id)
    : await supabase.from("sample_edits").insert({ sample_photo_id: samplePhotoId, editor_id: me.id, image_url: pub.publicUrl });
  if (error) return { error: "보정본을 저장하지 못했어요. 잠시 후 다시 해 주세요." };

  const old = pathFromPublicUrl(existing?.image_url ?? null, "sample-edits");
  if (old && old !== path && old.startsWith(`${me.id}/`)) await supabase.storage.from("sample-edits").remove([old]);
  revalidatePath("/me");
  revalidatePath("/editors");
  revalidatePath(`/users/${me.id}`);
  return { ok: true };
}

export async function deleteSampleEdit(samplePhotoId: string): Promise<MediaResult> {
  const me = await requireMe("/me");
  if (!UUID.test(samplePhotoId)) return { error: "잘못된 요청이에요." };
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("sample_edits")
    .delete()
    .eq("sample_photo_id", samplePhotoId)
    .eq("editor_id", me.id)
    .select("image_url")
    .maybeSingle();
  const old = pathFromPublicUrl(existing?.image_url ?? null, "sample-edits");
  if (old?.startsWith(`${me.id}/`)) await supabase.storage.from("sample-edits").remove([old]);
  revalidatePath("/me");
  revalidatePath("/editors");
  revalidatePath(`/users/${me.id}`);
  return { ok: true };
}
