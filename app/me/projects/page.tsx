import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, Notice, PageShell, PageTitle } from "@/components/page-shell";
import { StatusBadge, worksSummary } from "@/components/project-bits";
import { NotForYou } from "@/app/projects/not-for-you";
import { requireMe } from "@/lib/auth";
import { deadlineLabel } from "@/lib/dates";
import type { ShownStatus } from "@/lib/labels";
import { won } from "@/lib/money";
import { ownerStatus, PROJECT_COLUMNS, sortWorks, type ProjectRow } from "@/lib/projects";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { OwnerActions } from "./owner-actions";

export const metadata: Metadata = { title: "내 프로젝트 · 스냅패스" };

const TABS: { key: string; label: string; match: ShownStatus[] }[] = [
  { key: "all", label: "전체", match: [] },
  { key: "recruiting", label: "모집 중", match: ["recruiting", "upcoming"] },
  { key: "contracting", label: "계약 대기", match: ["contracting"] },
  { key: "working", label: "작업 중", match: ["working"] },
  { key: "reviewing", label: "검토 중", match: ["reviewing"] },
  { key: "completed", label: "완료", match: ["completed"] },
  { key: "ended", label: "마감·취소", match: ["closed", "cancelled"] },
];

const DONE: Record<string, string> = {
  created: "등록했어요.",
  updated: "저장했어요.",
  closed: "마감했어요. 남은 지원자에게 알림을 보냈어요.",
  cancelled: "프로젝트를 취소했어요.",
  deleted: "프로젝트를 지웠어요.",
};

// 내 프로젝트 (IA /me/projects, PRJ-14). 상태별 탭과 마감·취소·삭제
export default async function MyProjectsPage(props: PageProps<"/me/projects">) {
  const sp = await props.searchParams;
  const me = await requireMe("/me/projects");
  if (me.role !== "client") return <NotForYou />;

  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select(`${PROJECT_COLUMNS}, applications(count), contracts(id, status)`)
    .eq("client_id", me.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const rows = ((data ?? []) as unknown as (ProjectRow & { applications: { count: number }[]; contracts: { id: string; status: string }[] })[]).map((p) => ({
    ...sortWorks(p),
    shown: ownerStatus(p),
    applicants: p.applications?.[0]?.count ?? 0,
    dealId: p.contracts?.find((c) => c.status !== "cancelled")?.id ?? null,
  }));

  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0];
  const list = tab.match.length ? rows.filter((r) => tab.match.includes(r.shown)) : rows;
  const done = typeof sp.done === "string" ? DONE[sp.done] : undefined;

  return (
    <PageShell>
      {done && <Notice>{done}</Notice>}
      <PageTitle eyebrow="작가" title="내 프로젝트">
        <Link href="/projects/new" className="inline-flex h-11 items-center rounded-md bg-brand px-4 text-[0.95rem] font-semibold text-brand-foreground hover:bg-brand/90">
          프로젝트 등록하기
        </Link>
      </PageTitle>

      {/* 0개인 탭은 숨겨 휴대폰에서도 한 줄에 들어가게 한다 (전체와 지금 탭은 늘 보인다) */}
      <nav aria-label="상태" className="relative mt-6 border-b border-zinc-200">
        <ul className="-mx-1 flex gap-1 overflow-x-auto whitespace-nowrap">
          {TABS.map((t) => {
            const n = t.match.length ? rows.filter((r) => t.match.includes(r.shown)).length : rows.length;
            const current = t.key === tab.key;
            if (n === 0 && !current && t.key !== "all") return null;
            return (
              <li key={t.key}>
                <Link
                  href={t.key === "all" ? "/me/projects" : `/me/projects?tab=${t.key}`}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 px-3 text-sm",
                    current ? "border-brand font-semibold text-brand" : "border-transparent text-zinc-600 hover:text-zinc-950",
                  )}
                >
                  {t.label} <span className="tabular-nums text-zinc-500">{n}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-6">
        {list.length === 0 ? (
          <EmptyState title={rows.length === 0 ? "아직 등록한 프로젝트가 없어요" : "이 상태의 프로젝트가 없어요"}>
            {rows.length === 0 && (
              <Link href="/projects/new" className="font-semibold text-brand underline underline-offset-4">
                프로젝트 등록하기
              </Link>
            )}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
            {list.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:gap-6 md:px-5">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={p.shown} />
                    <Link href={`/projects/${p.id}`} className="truncate font-semibold hover:underline hover:underline-offset-4">
                      {p.title}
                    </Link>
                  </div>
                  {/* 조각마다 줄바꿈하지 않게 묶어서, 좁은 화면에서는 조각 사이에서만 줄이 바뀐다 */}
                  <p className="flex flex-wrap gap-x-1.5 text-sm text-zinc-600 tabular-nums">
                    {[
                      worksSummary(p.works),
                      won(p.budget),
                      `지원자 ${p.applicants}명`,
                      // 모집 마감일은 모집 단계에서만. 거래가 시작된 줄은 거래 화면에서 납기를 본다
                      ...(["upcoming", "recruiting", "closed"].includes(p.shown) ? [deadlineLabel(p.recruit_end_at)] : []),
                    ].map((t, i, all) => (
                      <span key={i} className="whitespace-nowrap">
                        {t}
                        {i < all.length - 1 && <span className="ml-1.5 text-zinc-400">·</span>}
                      </span>
                    ))}
                  </p>
                </div>
                <OwnerActions projectId={p.id} status={p.shown} applicants={p.applicants} dealId={p.dealId} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageShell>
  );
}
