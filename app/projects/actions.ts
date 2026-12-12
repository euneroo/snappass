"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMe } from "@/lib/auth";
import { kstDate, kstEndOf, kstStartOf } from "@/lib/dates";
import { DIFFICULTY_OPTIONS, SHOOT_TYPE_OPTIONS, valuesOf, WORK_TYPE_OPTIONS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { friendly } from "@/lib/errors";

export type FormState = { error?: string; step?: 1 | 2 | 3 } | undefined;

const num = (label: string, min: number, max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? (v.replaceAll(",", "").trim() === "" ? undefined : Number(v.replaceAll(",", ""))) : v),
    z
      .number({ error: `${label}을(를) 숫자로 적어 주세요.` })
      .int(`${label}은(는) 정수로 적어 주세요.`)
      .min(min, `${label}은(는) ${min.toLocaleString("ko-KR")} 이상이어야 해요.`)
      .max(max, `${label}이(가) 너무 커요.`),
  );
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜를 골라 주세요.");

const step1 = z.object({
  title: z.string().trim().min(2, "제목은 2자 이상 적어 주세요.").max(80, "제목은 80자까지예요."),
  shoot_type: z.enum(valuesOf(SHOOT_TYPE_OPTIONS), { error: "촬영 종류를 골라 주세요." }),
  description: z.string().trim().min(10, "설명은 10자 이상 적어 주세요.").max(5000, "설명은 5,000자까지예요."),
});
const step2 = z.object({
  works: z
    .array(z.object({ work_type: z.enum(valuesOf(WORK_TYPE_OPTIONS)), quantity: num("수량", 1, 100000) }))
    .min(1, "맡길 작업을 하나 이상 골라 주세요."),
  difficulty: z.enum(valuesOf(DIFFICULTY_OPTIONS), { error: "난이도를 골라 주세요." }),
  revision_limit: num("수정 횟수", 0, 10),
  allow_portfolio: z.boolean(),
});
const step3 = z.object({
  work_days: num("작업일", 1, 365),
  budget: num("예산", 1000, 100_000_000),
  recruit_start: day,
  recruit_end: day,
});

function readWorks(fd: FormData) {
  return fd.getAll("works").map((w) => ({ work_type: String(w), quantity: fd.get(`qty_${String(w)}`) }));
}

function parseAll(fd: FormData) {
  const a = step1.safeParse({ title: fd.get("title"), shoot_type: fd.get("shoot_type"), description: fd.get("description") });
  if (!a.success) return { error: a.error.issues[0].message, step: 1 as const };
  const b = step2.safeParse({
    works: readWorks(fd),
    difficulty: fd.get("difficulty"),
    revision_limit: fd.get("revision_limit"),
    allow_portfolio: fd.get("allow_portfolio") === "on",
  });
  if (!b.success) return { error: b.error.issues[0].message, step: 2 as const };
  const c = step3.safeParse({
    work_days: fd.get("work_days"),
    budget: fd.get("budget"),
    recruit_start: fd.get("recruit_start"),
    recruit_end: fd.get("recruit_end"),
  });
  if (!c.success) return { error: c.error.issues[0].message, step: 3 as const };
  if (c.data.recruit_end < c.data.recruit_start) return { error: "마감일은 시작일보다 뒤여야 해요.", step: 3 as const };
  return { data: { ...a.data, ...b.data, ...c.data } };
}

// 시작일이 오늘이면 지금부터, 아니면 그날 0시 (PRJ-07: 오늘 이후면 모집 예정)
const startAt = (d: string) => (d <= kstDate(new Date()) ? new Date().toISOString() : kstStartOf(d));

// 프로젝트 등록 (PRJ-01, PRJ-02). 프로젝트와 작업, 표준 작업일을 create_project 한 번으로 저장한다
export async function createProject(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe("/projects/new");
  if (me.role !== "client") return { error: "작가만 프로젝트를 등록할 수 있어요." };

  const parsed = parseAll(fd);
  if ("error" in parsed) return parsed;
  const v = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_project", {
    p: {
      title: v.title,
      description: v.description,
      shoot_type: v.shoot_type,
      difficulty: v.difficulty,
      budget: v.budget,
      work_days: v.work_days,
      revision_limit: v.revision_limit,
      allow_portfolio: v.allow_portfolio,
      recruit_start_at: startAt(v.recruit_start),
      recruit_end_at: kstEndOf(v.recruit_end),
      works: v.works,
      // AI 견적을 본 경우 그 견적을 이 프로젝트에 연결한다 (AI-05). 내 것이고 아직 연결 안 된 것만 DB가 연결한다
      ai_estimate_id: /^[0-9a-f-]{36}$/i.test(String(fd.get("ai_estimate_id") ?? "")) ? String(fd.get("ai_estimate_id")) : null,
    },
  });
  if (error) return { error: friendly(error.message), step: 3 };

  revalidatePath("/", "layout");
  redirect(`/me/projects?done=created&id=${data}`);
}

// 프로젝트 수정 (PRJ-08~10). 지원이 들어왔으면 제목·설명·마감일만 보낸다. 나머지 판단은 update_project가 다시 한다
export async function updateProject(projectId: string, locked: boolean, _: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe(`/projects/${projectId}/edit`);
  if (me.role !== "client") return { error: "작가만 고칠 수 있어요." };
  const supabase = await createClient();

  const { data: current } = await supabase
    .from("projects")
    .select("client_id, recruit_end_at")
    .eq("id", projectId)
    .maybeSingle();
  if (!current || current.client_id !== me.id) return { error: "내 프로젝트만 고칠 수 있어요." };

  const endDay = String(fd.get("recruit_end") ?? "");
  const endChanged = endDay && endDay !== kstDate(current.recruit_end_at);

  let p: Record<string, unknown>;
  if (locked) {
    const a = step1.pick({ title: true, description: true }).safeParse({ title: fd.get("title"), description: fd.get("description") });
    if (!a.success) return { error: a.error.issues[0].message, step: 1 };
    p = { ...a.data };
  } else {
    const parsed = parseAll(fd);
    if ("error" in parsed) return parsed;
    const v = parsed.data;
    p = {
      title: v.title,
      description: v.description,
      shoot_type: v.shoot_type,
      difficulty: v.difficulty,
      budget: v.budget,
      work_days: v.work_days,
      revision_limit: v.revision_limit,
      allow_portfolio: v.allow_portfolio,
      works: v.works,
    };
  }
  if (endChanged) p.recruit_end_at = kstEndOf(endDay);

  const { error } = await supabase.rpc("update_project", { p_project_id: projectId, p });
  if (error) return { error: friendly(error.message), step: locked ? 1 : 3 };

  revalidatePath("/", "layout");
  redirect(`/me/projects?done=updated&id=${projectId}`);
}

// 지원하기 (APP-01~08). 금액·마감·중복은 apply_to_project가 다시 확인한다
export type ApplyState = { error?: string } | undefined;

const applySchema = z.object({
  message: z.string().trim().min(1, "소개를 적어 주세요.").max(3000, "소개는 3,000자까지예요."),
  amount: num("희망 금액", 1, 100_000_000),
  amount_reason: z.string().trim().max(1000).optional(),
  days: num("작업일", 1, 365).optional(),
});

export async function applyToProject(projectId: string, _: ApplyState, fd: FormData): Promise<ApplyState> {
  const me = await requireMe(`/projects/${projectId}`);
  if (me.role !== "editor") return { error: "편집자만 지원할 수 있어요." };

  const parsed = applySchema.safeParse({
    message: fd.get("message"),
    amount: fd.get("amount"),
    amount_reason: fd.get("amount_reason") ?? undefined,
    days: fd.get("days") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("apply_to_project", {
    p_project_id: projectId,
    p_message: v.message,
    p_amount: v.amount,
    p_amount_reason: v.amount_reason || null,
    p_days: v.days ?? null,
  });
  if (error) return { error: friendly(error.message) };

  revalidatePath("/", "layout");
  redirect("/me/applications?done=applied");
}

// 북마크 넣기·빼기. RLS가 본인 것만 허용한다
export async function toggleBookmark(projectId: string, on: boolean) {
  const me = await requireMe(`/projects/${projectId}`);
  const supabase = await createClient();
  if (on) {
    await supabase.from("bookmarks").upsert({ user_id: me.id, project_id: projectId }, { ignoreDuplicates: true });
  } else {
    await supabase.from("bookmarks").delete().eq("user_id", me.id).eq("project_id", projectId);
  }
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/me/bookmarks");
}
