import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, Notice, PageShell, PageTitle } from "@/components/page-shell";
import { NotForYou } from "@/app/projects/not-for-you";
import { requireMe } from "@/lib/auth";
import { monthDay } from "@/lib/dates";
import { REJECT_REASON_LABEL } from "@/lib/labels";
import { won } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { OfferResponse } from "./offer-response";

export const metadata: Metadata = { title: "내 지원 현황 · 스냅패스" };

type Row = {
  id: string;
  project_id: string;
  proposed_amount: number;
  proposed_days: number;
  status: "pending" | "accepted" | "rejected";
  reject_reason: string | null;
  offered_amount: number | null;
  offered_days: number | null;
  created_at: string;
  updated_at: string;
  project: { title: string; budget: number; status: string } | null;
  contracts: { id: string; status: string; editor_signed_at: string | null; originals_url: string | null }[];
};

const DONE: Record<string, string> = {
  applied: "지원했어요. 작가에게 알림을 보냈어요.",
  agreed: "동의했어요. 계약서가 만들어졌어요.",
  declined: "거부했어요. 이 지원은 끝났어요.",
};

// 수락된 뒤에는 "수락됨" 대신 거래의 지금 단계를 보여준다 (유저플로우 3-4 표)
function dealStage(c: Row["contracts"][number], projectStatus?: string): { label: string; mine: boolean; cta: string } {
  if (c.status === "signing") return c.editor_signed_at ? { label: "작가 서명 기다리는 중", mine: false, cta: "거래 보기" } : { label: "서명할 차례", mine: true, cta: "계약서 보고 서명하기" };
  if (projectStatus === "contracting") return { label: "작가 결제 기다리는 중", mine: false, cta: "거래 보기" };
  if (projectStatus === "working") return c.originals_url ? { label: "작업할 차례", mine: true, cta: "원본 받고 납품하기" } : { label: "원본 링크 기다리는 중", mine: false, cta: "거래 보기" };
  if (projectStatus === "reviewing") return { label: "작가 검토 중", mine: false, cta: "거래 보기" };
  if (projectStatus === "completed") return { label: "완료", mine: false, cta: "거래 보기" };
  return { label: "수락됨", mine: false, cta: "거래 보기" };
}

// 내 지원 현황 (IA /me/applications, APP-17). 결과와 거절 이유, 바뀐 조건 동의·거부
export default async function MyApplicationsPage(props: PageProps<"/me/applications">) {
  const sp = await props.searchParams;
  const me = await requireMe("/me/applications");
  if (me.role !== "editor") return <NotForYou who="편집자" />;

  const supabase = await createClient();
  const { data } = await supabase
    .from("applications")
    .select(
      "id, project_id, proposed_amount, proposed_days, status, reject_reason, offered_amount, offered_days, created_at, updated_at, project:projects(title, budget, status), contracts(id, status, editor_signed_at, originals_url)",
    )
    .eq("editor_id", me.id)
    .order("updated_at", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  const done = typeof sp.done === "string" ? DONE[sp.done] : undefined;

  return (
    <PageShell width="narrow">
      {done && <Notice>{done}</Notice>}
      <PageTitle eyebrow="편집자" title="내 지원 현황" />

      <div className="mt-6">
        {rows.length === 0 ? (
          <EmptyState title="아직 지원한 프로젝트가 없어요">
            <Link href="/projects" className="font-semibold text-brand underline underline-offset-4">
              모집 중인 프로젝트 보기
            </Link>
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map((a) => {
              const contract = a.contracts.find((c) => c.status !== "cancelled");
              const waitingOffer = a.status === "accepted" && !contract;
              const stage = contract ? dealStage(contract, a.project?.status) : null;
              const label =
                a.status === "pending" ? "검토 중" : a.status === "rejected" ? "거절됨" : waitingOffer ? "조건 확인 필요" : stage?.label ?? "수락됨";
              return (
                <li key={a.id} className={cn("rounded-md border bg-white p-5", waitingOffer || stage?.mine ? "border-brand" : "border-zinc-200")}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span
                        className={cn(
                          "text-sm font-semibold",
                          a.status === "accepted" ? "text-brand" : a.status === "rejected" ? "text-zinc-500" : "text-zinc-800",
                        )}
                      >
                        {label}
                      </span>
                      <Link href={`/projects/${a.project_id}`} className="font-semibold hover:underline hover:underline-offset-4">
                        {a.project?.title ?? "프로젝트"}
                      </Link>
                    </div>
                    <p className="text-right text-sm text-zinc-600 tabular-nums">
                      내 희망 {won(a.proposed_amount)} · {a.proposed_days}일
                      <br />
                      {monthDay(a.created_at)} 지원
                    </p>
                  </div>

                  {a.status === "rejected" && a.reject_reason && (
                    <p className="mt-3 text-sm text-zinc-700">{REJECT_REASON_LABEL[a.reject_reason]}</p>
                  )}

                  {waitingOffer && (
                    <>
                      <p className="mt-4 rounded-md bg-[#f7f7f6] px-4 py-3 text-[0.95rem] tabular-nums">
                        작가가 조건을 바꿔 수락했어요.{" "}
                        <strong>
                          {won(a.offered_amount ?? 0)} · 원본 받은 뒤 {a.offered_days}일
                        </strong>
                        <span className="text-zinc-600"> (내 희망 {won(a.proposed_amount)} · {a.proposed_days}일)</span>
                      </p>
                      <OfferResponse applicationId={a.id} />
                    </>
                  )}

                  {contract && stage && (
                    <div className="mt-4 flex justify-end border-t border-zinc-100 pt-4">
                      <Link
                        href={`/deals/${contract.id}`}
                        className={cn(
                          "inline-flex h-11 items-center rounded-md px-5 text-sm font-semibold",
                          stage.mine ? "bg-brand text-brand-foreground hover:bg-brand/90" : "border border-zinc-300 bg-white text-zinc-900 hover:border-zinc-900",
                        )}
                      >
                        {stage.cta}
                      </Link>
                    </div>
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
