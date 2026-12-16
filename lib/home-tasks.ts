import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ShownStatus } from "@/lib/labels";
import { ownerStatus } from "@/lib/projects";

// 로그인 뒤 홈의 "할 일" (화면 설계 2-1, PRD 결정 기록 2026-12-16).
// 내 차례인 것을 먼저, 상대를 기다리는 것을 뒤에 둔다. 단계 이름은 내 지원 현황(유저플로우 3-4)과 같은 말을 쓴다.
export type HomeTask = {
  key: string;
  href: string;
  title: string;
  stage: string;
  cta: string;
  mine: boolean;
  status: ShownStatus;
};

type DealRow = {
  id: string;
  status: "signing" | "signed" | "cancelled";
  client_id: string;
  editor_id: string;
  client_signed_at: string | null;
  editor_signed_at: string | null;
  originals_url: string | null;
  project: { title: string; status: ShownStatus } | null;
  reviews: { reviewer_id: string }[];
};

function dealTask(d: DealRow, meId: string): HomeTask | null {
  const p = d.project;
  if (!p || d.status === "cancelled") return null;
  const isClient = d.client_id === meId;
  const base = { key: `deal-${d.id}`, href: `/deals/${d.id}`, title: p.title, status: p.status };
  const wait = (stage: string) => ({ ...base, stage, cta: "거래 보기", mine: false });
  const mine = (stage: string, cta: string) => ({ ...base, stage, cta, mine: true });

  if (d.status === "signing") {
    const signed = isClient ? d.client_signed_at : d.editor_signed_at;
    return signed ? wait(`${isClient ? "편집자" : "작가"} 서명 기다리는 중`) : mine("서명할 차례", "계약서 보고 서명하기");
  }
  if (p.status === "contracting") return isClient ? mine("결제할 차례", "결제하기") : wait("작가 결제 기다리는 중");
  if (p.status === "working") {
    if (!d.originals_url) return isClient ? mine("원본 링크 보낼 차례", "원본 링크 보내기") : wait("원본 링크 기다리는 중");
    return isClient ? wait("편집자 작업 중") : mine("작업할 차례", "납품하기");
  }
  if (p.status === "reviewing") return isClient ? mine("결과물 확인할 차례", "결과물 확인하기") : wait("작가 검토 중");
  if (p.status === "completed") {
    // 끝난 거래는 내가 리뷰를 남기기 전까지만 보인다
    return d.reviews.some((r) => r.reviewer_id === meId) ? null : mine("리뷰 남길 차례", "리뷰 남기기");
  }
  return null;
}

const DEAL_COLUMNS =
  "id, status, client_id, editor_id, client_signed_at, editor_signed_at, originals_url, project:projects(title, status), reviews(reviewer_id)";

const byTurn = (a: HomeTask, b: HomeTask) => Number(b.mine) - Number(a.mine);

export async function clientTasks(meId: string): Promise<HomeTask[]> {
  const supabase = await createClient();
  const [{ data: deals }, { data: projects }] = await Promise.all([
    supabase.from("contracts").select(DEAL_COLUMNS).eq("client_id", meId).neq("status", "cancelled").order("created_at", { ascending: false }),
    supabase
      .from("projects")
      .select("id, title, status, recruit_start_at, recruit_end_at, applications(status)")
      .eq("client_id", meId)
      .eq("status", "recruiting")
      .is("deleted_at", null)
      .order("recruit_end_at", { ascending: true }),
  ]);

  const tasks: HomeTask[] = [];
  for (const d of (deals ?? []) as unknown as DealRow[]) {
    const t = dealTask(d, meId);
    if (t) tasks.push(t);
  }
  for (const p of projects ?? []) {
    const pending = (p.applications ?? []).filter((a: { status: string }) => a.status === "pending").length;
    const status = ownerStatus(p);
    if (status === "closed") continue; // 마감일이 지나 곧 마감 처리될 프로젝트
    tasks.push(
      pending > 0
        ? { key: `prj-${p.id}`, href: `/me/projects/${p.id}/applications`, title: p.title, stage: `지원자 ${pending}명`, cta: "지원자 비교하기", mine: true, status }
        : { key: `prj-${p.id}`, href: `/projects/${p.id}`, title: p.title, stage: "지원 기다리는 중", cta: "프로젝트 보기", mine: false, status },
    );
  }
  return tasks.sort(byTurn);
}

export async function editorTasks(meId: string): Promise<HomeTask[]> {
  const supabase = await createClient();
  const [{ data: deals }, { data: apps }] = await Promise.all([
    supabase.from("contracts").select(DEAL_COLUMNS).eq("editor_id", meId).neq("status", "cancelled").order("created_at", { ascending: false }),
    supabase
      .from("applications")
      .select("id, status, project:projects(title, status), contracts(id, status)")
      .eq("editor_id", meId)
      .in("status", ["pending", "accepted"])
      .order("updated_at", { ascending: false }),
  ]);

  const tasks: HomeTask[] = [];
  for (const d of (deals ?? []) as unknown as DealRow[]) {
    const t = dealTask(d, meId);
    if (t) tasks.push(t);
  }
  type AppRow = { id: string; status: string; project: { title: string; status: ShownStatus } | null; contracts: { status: string }[] };
  for (const a of (apps ?? []) as unknown as AppRow[]) {
    if (!a.project) continue;
    const base = { key: `app-${a.id}`, href: "/me/applications", title: a.project.title, status: a.project.status };
    if (a.status === "pending" && (a.project.status === "recruiting" || a.project.status === "upcoming")) {
      tasks.push({ ...base, stage: "지원 결과 기다리는 중", cta: "지원 현황 보기", mine: false });
    } else if (a.status === "accepted" && !a.contracts.some((c) => c.status !== "cancelled")) {
      // 작가가 금액이나 작업일을 바꿔 수락했다: 편집자가 동의하거나 거부해야 계약서가 생긴다
      tasks.push({ ...base, stage: "바뀐 조건에 답할 차례", cta: "조건 확인하기", mine: true });
    }
  }
  return tasks.sort(byTurn);
}
