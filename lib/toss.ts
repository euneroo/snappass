import "server-only";

// 토스페이먼츠 결제 승인 (PAY-02, PAY-03, PAY-06). 시크릿 키는 서버에서만 쓴다 (PAY-09)
// 인증: Basic base64("{시크릿 키}:") — 콜론을 붙여 인코딩한다 (토스 문서 "인증")
const API = "https://api.tosspayments.com/v1/payments";

function authHeader() {
  const key = process.env.TOSS_SECRET_KEY;
  if (!key) throw new Error("TOSS_SECRET_KEY가 없어요");
  return `Basic ${Buffer.from(`${key}:`, "utf8").toString("base64")}`;
}

export type TossPayment = { paymentKey: string; orderId: string; status: string; totalAmount: number; method: string | null };
export type TossResult = { ok: true; payment: TossPayment } | { ok: false; code: string; message: string };

export async function confirmPayment(paymentKey: string, orderId: string, amount: number): Promise<TossResult> {
  const res = await fetch(`${API}/confirm`, {
    method: "POST",
    headers: { Authorization: authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify({ paymentKey, orderId, amount }),
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, code: body.code ?? "UNKNOWN", message: body.message ?? "결제를 승인하지 못했어요" };
  return { ok: true, payment: body as TossPayment };
}

// 이미 승인된 결제를 주문번호로 다시 확인 (승인은 됐는데 저장이 실패했을 때)
export async function getPaymentByOrderId(orderId: string): Promise<TossResult> {
  const res = await fetch(`${API}/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: authHeader() },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, code: body.code ?? "UNKNOWN", message: body.message ?? "결제를 찾지 못했어요" };
  return { ok: true, payment: body as TossPayment };
}

export const tossConfigured = () => !!process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY && !!process.env.TOSS_SECRET_KEY;
