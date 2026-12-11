import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Notice, PageShell, PageTitle } from "@/components/page-shell";
import { NotForYou } from "@/app/projects/not-for-you";
import { requireMe } from "@/lib/auth";
import { feeOf, won } from "@/lib/money";
import { withholdingNotice } from "@/lib/tax";
import { createClient } from "@/lib/supabase/server";
import { PayButton } from "./pay-button";

export const metadata: Metadata = { title: "결제하기 · 스냅패스" };

// 결제 (IA /deals/[id]/pay, PAY-01~05, TAX-01·02·04, 화면 설계 7장)
export default async function PayPage(props: PageProps<"/deals/[id]/pay">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const me = await requireMe(`/deals/${id}/pay`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: c } = await supabase.from("contracts").select("id, client_id, status, amount, snapshot").eq("id", id).maybeSingle();
  if (!c) notFound();
  if (c.client_id !== me.id) return <NotForYou />;

  const { data: paid } = await supabase.from("payments").select("id").eq("contract_id", id).eq("status", "paid").maybeSingle();
  if (paid) redirect(`/deals/${id}`);
  if (c.status !== "signed") {
    return (
      <PageShell width="form">
        <PageTitle title="결제하기" />
        <p className="mt-6 text-[0.95rem]">양측이 서명을 마쳐야 결제할 수 있어요.</p>
        <Link href={`/deals/${id}`} className="mt-4 inline-block font-semibold text-brand underline underline-offset-4">
          거래 상세로
        </Link>
      </PageShell>
    );
  }

  const snap = c.snapshot as { project: { title: string }; editor: { name: string; business_type: string } };
  const tax = withholdingNotice(c.amount, snap.editor.business_type);
  const fail = typeof sp.fail === "string" ? sp.fail : undefined;

  return (
    <PageShell width="form">
      {fail && <Notice tone="error">{fail} 다시 결제할 수 있어요.</Notice>}
      <Link href={`/deals/${id}`} className="text-sm text-zinc-600 hover:text-zinc-950">
        ← 거래 상세
      </Link>
      <PageTitle title="결제하기" />
      <p className="mt-2 text-[0.95rem] text-zinc-700">{snap.project.title}</p>

      <section className="mt-6 rounded-md border border-zinc-200 bg-white p-5 tabular-nums">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-zinc-600">결제 금액</span>
          <span className="text-2xl font-bold tracking-[-0.02em]">{won(c.amount)}</span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
          <span className="text-zinc-600">편집자 정산 예정 (수수료 10% 뺀 금액)</span>
          <span>{won(c.amount - feeOf(c.amount))}</span>
        </div>
        <p className="mt-4 border-t border-zinc-100 pt-4 text-sm leading-relaxed text-zinc-700">
          작업이 끝나고 작가님이 승인할 때까지 스냅패스가 보관해요.
        </p>
      </section>

      <section aria-label="세금 안내" className="mt-4 rounded-md border border-zinc-300 bg-white p-5 text-[0.95rem] leading-relaxed">
        <p className="font-semibold">{tax.headline}</p>
        {tax.detail && (
          <details className="mt-2 text-sm text-zinc-700">
            <summary className="cursor-pointer text-zinc-600">자세히</summary>
            <p className="mt-2">{tax.detail}</p>
          </details>
        )}
        <p className="mt-3 text-xs text-zinc-500">안내용이며 실제 신고 의무와 세율은 세무사에게 확인하세요.</p>
      </section>

      <div className="mt-6">
        <PayButton contractId={id} customerKey={me.id} customerName={me.name} />
        <p className="mt-2 text-center text-sm text-zinc-500">테스트 결제예요. 실제로 돈이 나가지 않아요.</p>
      </div>
    </PageShell>
  );
}
