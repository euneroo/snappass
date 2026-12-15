import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { ShownStatus } from "@/lib/labels";
import type { WorkInput } from "@/lib/money";

// 프로젝트 읽기 (목록, 상세, 추천). 쓰기는 모두 DB 함수(rpc)로 한다.

export type ProjectRow = {
  id: string;
  client_id: string;
  title: string;
  description: string;
  shoot_type: string;
  difficulty: "normal" | "hard";
  budget: number;
  standard_days: number;
  work_days: number;
  revision_limit: number;
  allow_portfolio: boolean;
  recruit_start_at: string;
  recruit_end_at: string;
  status: "recruiting" | "closed" | "contracting" | "working" | "reviewing" | "completed" | "cancelled";
  edited_at: string | null;
  deleted_at: string | null;
  created_at: string;
  works: WorkInput[];
};

export const PROJECT_COLUMNS =
  "id, client_id, title, description, shoot_type, difficulty, budget, standard_days, work_days, revision_limit, allow_portfolio, recruit_start_at, recruit_end_at, status, edited_at, deleted_at, created_at, works:project_works(work_type, quantity)";

const WORK_ORDER = ["retouch", "color", "background", "reels"];
export function sortWorks<T extends { works: WorkInput[] }>(p: T): T {
  return { ...p, works: [...p.works].sort((a, b) => WORK_ORDER.indexOf(a.work_type) - WORK_ORDER.indexOf(b.work_type)) };
}

// 작가 본인이 보는 상태 (모집 예정·마감일 지남은 날짜로 계산)
export function ownerStatus(p: Pick<ProjectRow, "status" | "recruit_start_at" | "recruit_end_at">, now = new Date()): ShownStatus {
  if (p.status === "recruiting") {
    if (new Date(p.recruit_start_at) > now) return "upcoming";
    if (new Date(p.recruit_end_at) <= now) return "closed";
    return "recruiting";
  }
  return p.status;
}

// 공개 화면의 상태: 계약 대기부터는 모두 "모집 마감" (규칙 2, SRCH-07)
export function publicStatus(p: Pick<ProjectRow, "status" | "recruit_start_at" | "recruit_end_at">, now = new Date()): ShownStatus {
  const s = ownerStatus(p, now);
  return s === "upcoming" || s === "recruiting" || s === "cancelled" ? s : "closed";
}

// ---------- 목록 ----------

export type ListQuery = {
  q: string;
  shoot: string[];
  work: string[];
  min: number | null;
  max: number | null;
  from: string; // YYYY-MM-DD
  to: string;
  status: ("upcoming" | "recruiting" | "closed")[];
  sort: "latest" | "deadline" | "budget";
  page: number;
};

export const PAGE_SIZE = 10;
export const DEFAULT_STATUS: ListQuery["status"] = ["upcoming", "recruiting"];

const many = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? [v] : []).flatMap((s) => s.split(",")).map((s) => s.trim()).filter(Boolean);
const intOrNull = (v: string | string[] | undefined) => {
  const s = Array.isArray(v) ? v[0] : v;
  if (!s) return null;
  const n = Number(s.replaceAll(",", ""));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

export function parseListQuery(sp: Record<string, string | string[] | undefined>): ListQuery {
  const status = many(sp.status).filter((s): s is ListQuery["status"][number] => ["upcoming", "recruiting", "closed"].includes(s));
  const sort = one(sp.sort);
  const page = Math.max(1, intOrNull(sp.page) ?? 1);
  return {
    q: one(sp.q).trim().slice(0, 50),
    shoot: many(sp.shoot).filter((s) => ["ceremony", "outdoor", "iphone", "studio"].includes(s)),
    work: many(sp.work).filter((s) => ["color", "retouch", "background", "reels"].includes(s)),
    min: intOrNull(sp.min),
    max: intOrNull(sp.max),
    from: isDay(one(sp.from)) ? one(sp.from) : "",
    to: isDay(one(sp.to)) ? one(sp.to) : "",
    status: status.length ? status : DEFAULT_STATUS,
    sort: sort === "deadline" || sort === "budget" ? sort : "latest",
    page,
  };
}

// PostgREST 필터 문자열 안에 넣을 값: 구분 문자를 지우고 큰따옴표로 감싼다
const quoteLike = (s: string) => `"*${s.replace(/[",()*\\%_]/g, " ").trim()}*"`;

export async function listProjects(query: ListQuery) {
  const supabase = await createClient();
  const now = new Date().toISOString();

  const withWorkFilter = query.work.length > 0;
  let req = supabase
    .from("projects")
    .select(withWorkFilter ? `${PROJECT_COLUMNS}, wf:project_works!inner(work_type)` : PROJECT_COLUMNS, { count: "exact" })
    .is("deleted_at", null)
    .neq("status", "cancelled");

  // 모집 상태와 키워드를 한 번의 or(and(...))로 묶는다 (PostgREST는 같은 or를 두 번 받지 않는다)
  const statusParts: string[] = [];
  if (query.status.includes("upcoming")) statusParts.push(`and(status.eq.recruiting,recruit_start_at.gt.${now})`);
  if (query.status.includes("recruiting"))
    statusParts.push(`and(status.eq.recruiting,recruit_start_at.lte.${now},recruit_end_at.gt.${now})`);
  if (query.status.includes("closed")) {
    statusParts.push("status.in.(closed,contracting,working,reviewing,completed)");
    statusParts.push(`and(status.eq.recruiting,recruit_end_at.lte.${now})`);
  }
  const groups = [`or(${statusParts.join(",")})`];
  const keyword = query.q.replace(/[",()*\\%_]/g, " ").trim();
  if (keyword) groups.push(`or(title.ilike.${quoteLike(keyword)},description.ilike.${quoteLike(keyword)})`);
  req = req.or(`and(${groups.join(",")})`);

  if (query.shoot.length) req = req.in("shoot_type", query.shoot);
  if (withWorkFilter) req = req.in("wf.work_type", query.work);
  if (query.min != null) req = req.gte("budget", query.min);
  if (query.max != null) req = req.lte("budget", query.max);
  if (query.from) req = req.gte("recruit_end_at", `${query.from}T00:00:00+09:00`);
  if (query.to) req = req.lte("recruit_end_at", `${query.to}T23:59:59+09:00`);

  if (query.sort === "deadline") req = req.order("recruit_end_at", { ascending: true });
  if (query.sort === "budget") req = req.order("budget", { ascending: false });
  req = req.order("created_at", { ascending: false });

  const fromIdx = (query.page - 1) * PAGE_SIZE;
  const { data, count, error } = await req.range(fromIdx, fromIdx + PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as ProjectRow[];
  return { rows: rows.map(sortWorks), total: count ?? 0 };
}

// ---------- 상세 ----------

// 상세 화면과 탭 제목(generateMetadata)이 같은 요청에서 한 번만 읽도록 cache로 감싼다
export const getProject = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select(`${PROJECT_COLUMNS}, client:profiles!projects_client_id_fkey(id, name, client_profiles(studio_name))`)
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const row = data as unknown as ProjectRow & {
    client: { id: string; name: string; client_profiles: { studio_name: string } | null } | null;
  };
  return sortWorks(row);
});

// ---------- 추천 (규칙 0-1) ----------
// 모집 중(시작일 지남, 마감일 전, 숨김 아님) 중 같은 촬영 종류 + 작업이 하나 이상 겹치는 것, 마감임박순 최대 4개.
// 모자라면 같은 촬영 종류만 맞는 것으로 채운다.
export async function recommendProjects(opts: {
  shootType: string;
  workTypes: string[];
  excludeIds?: string[];
  limit?: number;
}) {
  const supabase = await createClient();
  const now = new Date().toISOString();
  const { data } = await supabase
    .from("projects")
    .select(PROJECT_COLUMNS)
    .is("deleted_at", null)
    .eq("status", "recruiting")
    .eq("shoot_type", opts.shootType)
    .lte("recruit_start_at", now)
    .gt("recruit_end_at", now)
    .order("recruit_end_at", { ascending: true })
    .limit(40);
  const exclude = new Set(opts.excludeIds ?? []);
  const rows = ((data ?? []) as unknown as ProjectRow[]).filter((p) => !exclude.has(p.id)).map(sortWorks);
  const overlaps = (p: ProjectRow) => p.works.some((w) => opts.workTypes.includes(w.work_type));
  const limit = opts.limit ?? 4;
  return [...rows.filter(overlaps), ...rows.filter((p) => !overlaps(p))].slice(0, limit);
}

// 마감이 가까운 모집 중 프로젝트 (홈)
export async function recruitingSoon(limit = 3) {
  const supabase = await createClient();
  const now = new Date().toISOString();
  const { data } = await supabase
    .from("projects")
    .select(PROJECT_COLUMNS)
    .is("deleted_at", null)
    .eq("status", "recruiting")
    .lte("recruit_start_at", now)
    .gt("recruit_end_at", now)
    .order("recruit_end_at", { ascending: true })
    .limit(limit);
  return ((data ?? []) as unknown as ProjectRow[]).map(sortWorks);
}
