"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BUSINESS_TYPE_OPTIONS, SHOOT_TYPE_OPTIONS, valuesOf, WORK_TYPE_OPTIONS } from "@/lib/labels";

export type ProfileFormState = { ok?: boolean; error?: string } | undefined;

const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const optionalUrl = z.preprocess(
  emptyToNull,
  z.url({ protocol: /^https?$/, error: "주소는 https:// 로 시작하게 적어 주세요." }).nullable(),
);
const optionalInt = (label: string) =>
  z.preprocess(
    (v) => (typeof v === "string" ? (v.replaceAll(",", "").trim() === "" ? null : Number(v.replaceAll(",", ""))) : v),
    z.number({ error: `${label}은 숫자로 적어 주세요.` }).int().min(0, `${label}은 0 이상이어야 해요.`).max(100_000_000).nullable(),
  );

const common = z.object({
  name: z.string().trim().min(1, "이름을 적어 주세요.").max(40, "이름은 40자까지 적을 수 있어요."),
  bio: z.preprocess(emptyToNull, z.string().trim().max(1000, "소개는 1000자까지 적을 수 있어요.").nullable()),
});

const clientSchema = z.object({
  studio_name: z.string().trim().min(1, "상호 또는 활동명을 적어 주세요.").max(40),
  main_shoot_type: z.preprocess(emptyToNull, z.enum(valuesOf(SHOOT_TYPE_OPTIONS)).nullable()),
  website: optionalUrl,
  business_type: z.enum(valuesOf(BUSINESS_TYPE_OPTIONS)),
});

const editorSchema = z.object({
  is_available: z.boolean(),
  main_shoot_type: z.preprocess(emptyToNull, z.enum(valuesOf(SHOOT_TYPE_OPTIONS)).nullable()),
  work_types: z.array(z.enum(valuesOf(WORK_TYPE_OPTIONS))),
  style_tags: z.array(z.string().trim().min(1).max(20, "스타일 태그는 20자까지예요.")).max(10, "스타일 태그는 10개까지 고를 수 있어요."),
  career_years: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number({ error: "경력은 숫자로 적어 주세요." }).int().min(0).max(60, "경력은 60년까지 적을 수 있어요."),
  ),
  photo_price: optionalInt("장당 단가"),
  reel_price: optionalInt("편당 단가"),
  portfolio_url: optionalUrl,
  business_type: z.enum(valuesOf(BUSINESS_TYPE_OPTIONS)),
});

// 스타일 태그: 고른 예시 + 직접 적은 것(쉼표로 구분). 중복은 뺀다
function readTags(formData: FormData) {
  const picked = formData.getAll("style_tags").map(String);
  const typed = String(formData.get("style_tags_extra") ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  return [...new Set([...picked, ...typed])];
}

// 내 프로필 저장 (PRF-01~03). RLS가 본인 행만, 칸 단위 권한이 정해진 칸만 고치게 막는다
export async function saveProfile(_: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const me = await requireMe("/me");
  if (!me.role) return { error: "역할을 먼저 골라 주세요." };

  const base = common.safeParse({ name: formData.get("name"), bio: formData.get("bio") });
  if (!base.success) return { error: base.error.issues[0].message };

  const supabase = await createClient();

  let roleUpdate;
  if (me.role === "client") {
    const parsed = clientSchema.safeParse({
      studio_name: formData.get("studio_name"),
      main_shoot_type: formData.get("main_shoot_type"),
      website: formData.get("website"),
      business_type: formData.get("business_type"),
    });
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    roleUpdate = supabase.from("client_profiles").update(parsed.data).eq("user_id", me.id);
  } else {
    const parsed = editorSchema.safeParse({
      is_available: formData.get("is_available") === "on",
      main_shoot_type: formData.get("main_shoot_type"),
      work_types: formData.getAll("work_types").map(String),
      style_tags: readTags(formData),
      career_years: formData.get("career_years"),
      photo_price: formData.get("photo_price"),
      reel_price: formData.get("reel_price"),
      portfolio_url: formData.get("portfolio_url"),
      business_type: formData.get("business_type"),
    });
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    roleUpdate = supabase.from("editor_profiles").update(parsed.data).eq("user_id", me.id);
  }

  // 공통 프로필과 역할 프로필은 서로 독립적인 칸이라 하나만 저장돼도 데이터가 어긋나지 않는다
  const [a, b] = await Promise.all([
    supabase.from("profiles").update(base.data).eq("id", me.id),
    roleUpdate,
  ]);
  if (a.error || b.error) return { error: "저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요." };

  revalidatePath("/", "layout");
  return { ok: true };
}
