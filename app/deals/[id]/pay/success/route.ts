import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { confirmPayment, getPaymentByOrderId } from "@/lib/toss";

// 토스 결제 성공 후 돌아오는 곳 (PAY-02, PAY-03, PAY-06, PAY-07)
// 1) 주문이 이 계약·이 작가의 것인지 2) 돌아온 금액 = 저장된 주문 금액 = 계약 금액인지 확인하고
// 3) 토스 승인 API를 부른 뒤 4) confirm_payment(비밀 키 전용)로 결제 완료 + 작업 중을 한 번에 저장한다.
// 같은 주소로 다시 들어와도 안전하다: 이미 승인된 결제는 주문번호로 조회해 저장만 다시 한다.
export async function GET(request: NextRequest, ctx: RouteContext<"/deals/[id]/pay/success">) {
  const { id } = await ctx.params;
  const q = request.nextUrl.searchParams;
  const paymentKey = q.get("paymentKey") ?? "";
  const orderId = q.get("orderId") ?? "";
  const amount = Number(q.get("amount"));
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  const fail = (msg: string) => to(`/deals/${id}/pay?fail=${encodeURIComponent(msg)}`);

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return to(`/login?next=${encodeURIComponent(`/deals/${id}`)}`);
  if (!paymentKey || !orderId || !Number.isInteger(amount)) return fail("결제 정보가 올바르지 않아요.");

  const admin = createAdminClient();
  const { data: pay } = await admin
    .from("payments")
    .select("id, status, amount, payment_key, contract:contracts(id, client_id, amount)")
    .eq("order_id", orderId)
    .maybeSingle();
  const contract = pay?.contract as unknown as { id: string; client_id: string; amount: number } | null;
  if (!pay || !contract || contract.id !== id || contract.client_id !== userId) return fail("주문을 찾을 수 없어요.");
  if (pay.status === "paid") return to(`/deals/${id}?done=paid`);

  // 금액 검증 (PAY-03): 주소의 금액을 조작했으면 토스에 승인을 요청하지 않는다
  if (amount !== pay.amount || amount !== contract.amount) {
    await supabase.rpc("fail_payment", { p_order_id: orderId });
    return fail("결제 금액이 계약 금액과 달라 결제를 진행하지 않았어요.");
  }

  let result = await confirmPayment(paymentKey, orderId, amount);
  if (!result.ok && (result.code === "ALREADY_PROCESSED_PAYMENT" || result.code === "ALREADY_COMPLETED_PAYMENT")) {
    result = await getPaymentByOrderId(orderId);
  }
  if (!result.ok || result.payment.status !== "DONE" || result.payment.totalAmount !== amount) {
    await supabase.rpc("fail_payment", { p_order_id: orderId });
    return fail(result.ok ? "결제가 끝나지 않았어요." : `${result.message}`);
  }

  // 저장이 한 번 실패하면 한 번 더 시도한다. 그래도 실패하면 같은 주소를 다시 열면 이어서 저장된다 (PAY-06)
  let saved = await admin.rpc("confirm_payment", {
    p_order_id: orderId,
    p_payment_key: result.payment.paymentKey,
    p_amount: result.payment.totalAmount,
    p_method: result.payment.method,
  });
  if (saved.error) {
    saved = await admin.rpc("confirm_payment", {
      p_order_id: orderId,
      p_payment_key: result.payment.paymentKey,
      p_amount: result.payment.totalAmount,
      p_method: result.payment.method,
    });
  }
  if (saved.error) {
    return to(`/deals/${id}?fail=${encodeURIComponent("결제는 됐지만 저장이 늦어지고 있어요. 잠시 뒤 결제 완료 주소를 다시 열어 주세요.")}`);
  }
  return to(`/deals/${id}?done=paid`);
}
