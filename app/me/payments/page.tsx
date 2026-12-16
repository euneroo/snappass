import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageShell, PageTitle } from "@/components/page-shell";
import { requireMe } from "@/lib/auth";
import { monthDay } from "@/lib/dates";
import { won } from "@/lib/money";
import { withholdingNotice } from "@/lib/tax";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "결제·정산 내역 · 스냅패스" };

const PAY_STATUS: Record<string, string> = { ready: "대기", paid: "결제 완료", failed: "실패", refunded: "환불" };

type Snap = { project: { title: string }; editor: { business_type: string } };

// 결제·정산 내역 (IA /me/payments, PAY-08, TAX-03). 작가는 결제(실패 포함), 편집자는 정산. 본인 것만 (RLS)
export default async function PaymentsPage() {
  const me = await requireMe("/me/payments");
  const supabase = await createClient();

  if (me.role === "editor") {
    const { data } = await supabase
      .from("payouts")
      .select("id, gross_amount, fee_amount, withholding_amount, net_amount, status, paid_at, created_at, contract:contracts(id, snapshot)")
      .eq("editor_id", me.id)
      .order("created_at", { ascending: false });
    const rows = (data ?? []) as unknown as {
      id: string; gross_amount: number; fee_amount: number; net_amount: number; status: string; paid_at: string | null; created_at: string;
      contract: { id: string; snapshot: Snap } | null;
    }[];
    return (
      <PageShell width="narrow">
        <PageTitle title="정산 내역" />
        <p className="mt-3 text-sm text-zinc-600">세금은 별도로 처리될 수 있어요. 과제에서는 원천징수 0원으로 정산해요.</p>
        <div className="mt-6">
          {rows.length === 0 ? (
            <EmptyState title="아직 정산 내역이 없어요">
              <p>작가가 완료를 승인하면 수수료 10%를 뺀 금액이 여기에 쌓여요.</p>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-[#e4e4e4] border-y border-t-ink border-b-[#e4e4e4]">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-5 tabular-nums">
                  <div className="flex flex-col gap-1">
                    <Link href={`/deals/${r.contract?.id}`} className="font-semibold hover:underline hover:underline-offset-4">
                      {r.contract?.snapshot.project.title}
                    </Link>
                    <span className="text-sm text-zinc-600">
                      {monthDay(r.paid_at ?? r.created_at)} · 계약 {won(r.gross_amount)} − 수수료 {won(r.fee_amount)}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0">
                    <p className="text-[1.25rem] leading-tight font-semibold">{won(r.net_amount)}</p>
                    <p className="text-sm text-zinc-600">{r.status === "paid" ? "지급 완료" : "지급 대기"}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PageShell>
    );
  }

  const { data } = await supabase
    .from("payments")
    .select("id, order_id, amount, method, status, paid_at, created_at, contract:contracts!inner(id, client_id, status, snapshot)")
    .eq("contract.client_id", me.id)
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as {
    id: string; order_id: string; amount: number; method: string | null; status: string; paid_at: string | null; created_at: string;
    contract: { id: string; status: string; snapshot: Snap };
  }[];
  // 실패한 결제 아래 "다시 결제하기"는 그 계약이 아직 결제를 기다릴 때(서명 완료, 결제 완료 건 없음)만 보인다
  const paidContracts = new Set(rows.filter((r) => r.status === "paid").map((r) => r.contract.id));
  // 최신 순이므로 계약마다 가장 최근 실패 건 하나에만 단다
  const retryRows = new Set<string>();
  const seen = new Set<string>();
  for (const r of rows) {
    if (r.status !== "failed" || r.contract.status !== "signed" || paidContracts.has(r.contract.id) || seen.has(r.contract.id)) continue;
    seen.add(r.contract.id);
    retryRows.add(r.id);
  }

  return (
    <PageShell width="narrow">
      <PageTitle title="결제 내역" />
      <div className="mt-6">
        {rows.length === 0 ? (
          <EmptyState title="아직 결제 내역이 없어요" />
        ) : (
          <ul className="divide-y divide-[#e4e4e4] border-y border-t-ink border-b-[#e4e4e4]">
            {rows.map((r) => (
              <li key={r.id} className="py-5 tabular-nums">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <Link href={`/deals/${r.contract.id}`} className="font-semibold hover:underline hover:underline-offset-4">
                      {r.contract.snapshot.project.title}
                    </Link>
                    <span className="text-sm text-zinc-600">
                      {monthDay(r.paid_at ?? r.created_at)}
                      {r.method ? ` · ${r.method}` : ""}
                    </span>
                    {/* 토스 문의 때 불러 줄 수 있게 주문번호는 자르지 않고, 길면 줄을 바꾼다 */}
                    <span className="text-xs break-all text-zinc-500">주문번호 {r.order_id}</span>
                  </div>
                  <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0">
                    <p className={cn("text-[1.25rem] leading-tight font-semibold", r.status !== "paid" && "text-zinc-500")}>{won(r.amount)}</p>
                    <p className={cn("text-sm", r.status === "failed" ? "text-red-700" : "text-zinc-600")}>{PAY_STATUS[r.status]}</p>
                  </div>
                </div>
                {retryRows.has(r.id) && (
                  <Link
                    href={`/deals/${r.contract.id}/pay`}
                    className="mt-3 inline-flex h-10 items-center rounded-md bg-brand px-4 text-sm font-semibold text-brand-foreground hover:bg-brand/90"
                  >
                    다시 결제하기
                  </Link>
                )}
                {r.status === "paid" && (
                  <p className="mt-2 text-sm text-zinc-600">{withholdingNotice(r.amount, r.contract.snapshot.editor.business_type).short}</p>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-zinc-500">세금 안내는 안내용이며 실제 신고 의무와 세율은 세무사에게 확인하세요.</p>
      </div>
    </PageShell>
  );
}
