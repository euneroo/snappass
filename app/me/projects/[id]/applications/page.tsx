import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, Notice, PageShell, PageTitle } from "@/components/page-shell";
import { OutlineBadge, StatusBadge } from "@/components/project-bits";
import { NotForYou } from "@/app/projects/not-for-you";
import { requireMe } from "@/lib/auth";
import { monthDay } from "@/lib/dates";
import { APPLICATION_STATUS_LABEL, BUSINESS_TYPE_OPTIONS, labelOf, REJECT_REASON_LABEL, SHOOT_TYPE_OPTIONS } from "@/lib/labels";
import { won } from "@/lib/money";
import { getProject, ownerStatus } from "@/lib/projects";
import { createClient } from "@/lib/supabase/server";
import { Lighttable } from "@/components/compare/lighttable";
import { DETAIL_FOCUS, getEditTiles, getSamplePhotos } from "@/lib/samples";
import { ApplicantActions } from "./applicant-actions";

export const metadata: Metadata = { title: "지원자 관리 · 스냅패스" };

type AppRow = {
  id: string;
  editor_id: string;
  message: string;
  proposed_amount: number;
  amount_reason: string | null;
  proposed_days: number;
  status: "pending" | "accepted" | "rejected";
  reject_reason: string | null;
  offered_amount: number | null;
  offered_days: number | null;
  created_at: string;
  editor: {
    name: string;
    editor_profiles: { career_years: number; style_tags: string[] | null; business_type: string } | null;
  } | null;
};

// 지원자 관리 (IA /me/projects/[id]/applications, APP-10~15). 위에 지원자들의 보정본 비교 (CMP-05)
export default async function ApplicationsPage(props: PageProps<"/me/projects/[id]/applications">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const me = await requireMe(`/me/projects/${id}/applications`);
  const project = await getProject(id);
  if (!project) notFound();
  if (me.role !== "client" || project.client_id !== me.id) return <NotForYou />;

  const supabase = await createClient();
  const { data } = await supabase
    .from("applications")
    .select(
      "id, editor_id, message, proposed_amount, amount_reason, proposed_days, status, reject_reason, offered_amount, offered_days, created_at, editor:profiles!applications_editor_id_fkey(name, editor_profiles(career_years, style_tags, business_type))",
    )
    .eq("project_id", id)
    .order("created_at", { ascending: true });
  const apps = (data ?? []) as unknown as AppRow[];

  // 편집자별 평균 별점 (리뷰는 공개)
  const ids = apps.map((a) => a.editor_id);
  const { data: reviews } = ids.length
    ? await supabase.from("reviews").select("reviewee_id, rating").in("reviewee_id", ids)
    : { data: [] as { reviewee_id: string; rating: number }[] };
  const rating = (uid: string) => {
    const rs = (reviews ?? []).filter((r) => r.reviewee_id === uid).map((r) => r.rating);
    return rs.length ? { avg: rs.reduce((a, b) => a + b, 0) / rs.length, n: rs.length } : null;
  };

  // 이 프로젝트의 촬영 종류 원본 기준으로, 거절되지 않은 지원자들의 보정본만 (CMP-05)
  const photo = (await getSamplePhotos()).find((p) => p.shoot_type === project.shoot_type);
  const compareIds = apps.filter((a) => a.status !== "rejected").map((a) => a.editor_id);
  const tiles = photo && compareIds.length ? await getEditTiles(photo.id, compareIds) : [];

  const status = ownerStatus(project);
  const canDecide = status === "recruiting" || status === "upcoming";
  const order = { accepted: 0, pending: 1, rejected: 2 } as const;
  const sorted = [...apps].sort((a, b) => order[a.status] - order[b.status]);

  const done = sp.done === "accepted" ? "수락했어요. 편집자에게 알림을 보냈어요." : sp.done === "rejected" ? "거절했어요." : undefined;

  return (
    <PageShell width="narrow">
      {done && <Notice>{done}</Notice>}
      <Link href="/me/projects" className="text-sm text-zinc-600 hover:text-zinc-950">
        ← 내 프로젝트
      </Link>
      <PageTitle eyebrow="지원자 관리" title={project.title} />
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-zinc-600 tabular-nums">
        <StatusBadge status={status} />
        공개 예산 {won(project.budget)}, 작업일 원본 받은 뒤 {project.work_days}일, 지원자 {apps.length}명
      </div>

      {canDecide && apps.some((a) => a.status === "pending") && (
        <p className="mt-6 text-sm leading-relaxed text-zinc-700">
          한 명만 수락할 수 있어요. 수락하면 나머지 지원은 자동으로 거절되고 되돌릴 수 없어요.
        </p>
      )}

      {photo && compareIds.length > 0 && (
        <section className="mt-6" aria-labelledby="compare-title">
          <h2 id="compare-title" className="mb-3 text-base font-semibold">
            지원자 보정본 비교 · {labelOf(SHOOT_TYPE_OPTIONS, photo.shoot_type)} 표준 원본
          </h2>
          <Lighttable
            original={{ url: photo.preview_url, title: photo.title }}
            tiles={tiles}
            focus={DETAIL_FOCUS[photo.shoot_type]}
            emptyText="지원자 중 이 촬영 종류의 보정본을 올린 사람이 아직 없어요."
            caption={`지원자 ${compareIds.length}명 중 ${tiles.length}명이 이 원본의 보정본을 올렸어요. 이름을 누르면 공개 프로필을 봐요.`}
          />
        </section>
      )}

      <div className="mt-6">
        {sorted.length === 0 ? (
          <EmptyState title="아직 지원자가 없어요">
            <p>지원이 오면 알림으로 알려 드려요.</p>
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-4">
            {sorted.map((a) => {
              const ep = a.editor?.editor_profiles;
              const r = rating(a.editor_id);
              return (
                <li key={a.id} className="rounded-md border border-zinc-200 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/users/${a.editor_id}`} className="text-[1.05rem] font-semibold hover:underline hover:underline-offset-4">
                          {a.editor?.name ?? "편집자"}
                        </Link>
                        <OutlineBadge>{labelOf(BUSINESS_TYPE_OPTIONS, ep?.business_type ?? "none")}</OutlineBadge>
                        {a.status !== "pending" && (
                          <span className="text-sm font-medium text-zinc-700">{APPLICATION_STATUS_LABEL[a.status]}</span>
                        )}
                      </div>
                      <p className="text-sm text-zinc-600">
                        {ep?.style_tags?.length ? `${ep.style_tags.join(", ")} 스타일, ` : ""}경력 {ep?.career_years ?? 0}년
                        <span className="ml-2">{r ? `★ ${r.avg.toFixed(1)} 리뷰 ${r.n}개` : "아직 리뷰 없음"}</span>
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-lg font-bold">{won(a.proposed_amount)}</p>
                      <p className="text-sm text-zinc-600">원본 받은 뒤 {a.proposed_days}일 · {monthDay(a.created_at)} 지원</p>
                    </div>
                  </div>

                  <p className="mt-4 text-[0.95rem] leading-relaxed whitespace-pre-line text-zinc-800">{a.message}</p>
                  {a.amount_reason && (
                    <p className="mt-3 rounded-md bg-[#f7f7f6] px-3 py-2 text-sm text-zinc-700">
                      <span className="font-semibold">예산보다 높은 이유</span> {a.amount_reason}
                    </p>
                  )}

                  {a.status === "rejected" && a.reject_reason && (
                    <p className="mt-3 text-sm text-zinc-600">{REJECT_REASON_LABEL[a.reject_reason]}</p>
                  )}
                  {a.status === "accepted" && a.offered_amount != null && (
                    <p className="mt-3 text-sm text-zinc-700 tabular-nums">
                      합의 조건 {won(a.offered_amount)} · 원본 받은 뒤 {a.offered_days}일
                    </p>
                  )}

                  {canDecide && a.status === "pending" && (
                    <ApplicantActions
                      projectId={id}
                      applicationId={a.id}
                      editorName={a.editor?.name ?? "편집자"}
                      proposedAmount={a.proposed_amount}
                      proposedDays={a.proposed_days}
                      budget={project.budget}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PageShell>
  );
}
