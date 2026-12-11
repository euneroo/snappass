import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// 토스 결제 실패·결제창 닫음 (PAY-05): 대기 결제를 실패로 기록하고 결제 화면으로 돌아간다. 계약 대기는 그대로
export async function GET(request: NextRequest, ctx: RouteContext<"/deals/[id]/pay/fail">) {
  const { id } = await ctx.params;
  const q = request.nextUrl.searchParams;
  const orderId = q.get("orderId");
  const code = q.get("code");
  const message = code === "PAY_PROCESS_CANCELED" ? "결제를 취소했어요." : (q.get("message") ?? "결제하지 못했어요.");

  if (orderId) {
    const supabase = await createClient();
    await supabase.rpc("fail_payment", { p_order_id: orderId });
  }
  return NextResponse.redirect(new URL(`/deals/${id}/pay?fail=${encodeURIComponent(message.slice(0, 200))}`, request.url));
}
