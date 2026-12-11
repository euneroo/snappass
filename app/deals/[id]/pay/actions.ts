"use server";

import { requireMe } from "@/lib/auth";
import { friendly } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

// 결제 시작 (PAY-01, PAY-05): 남은 대기 결제를 실패로 바꾸고 새 주문번호를 만든다.
// 금액은 브라우저가 아니라 계약서에서 가져온다 (start_payment)
export async function startPayment(contractId: string): Promise<
  { orderId: string; amount: number; orderName: string } | { error: string }
> {
  const me = await requireMe(`/deals/${contractId}/pay`);
  if (me.role !== "client") return { error: "작가만 결제할 수 있어요." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_payment", { p_contract_id: contractId });
  if (error) return { error: friendly(error.message) };
  const row = (data as { order_id: string; amount: number; order_name: string }[])[0];
  return { orderId: row.order_id, amount: row.amount, orderName: row.order_name || "스냅패스 보정 작업" };
}
