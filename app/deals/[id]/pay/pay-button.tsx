"use client";

import { loadTossPayments } from "@tosspayments/tosspayments-sdk";
import { useState, useTransition } from "react";
import { startPayment } from "./actions";

// 결제하기 → 서버에서 주문번호 생성 → 토스 결제창 (PAY-02). 성공·실패는 주소로 돌아온다
export function PayButton({ contractId, customerKey, customerName }: { contractId: string; customerKey: string; customerName: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY;

  return (
    <div>
      <button
        type="button"
        disabled={pending || !clientKey}
        onClick={() =>
          start(async () => {
            setError(null);
            const order = await startPayment(contractId);
            if ("error" in order) return setError(order.error);
            try {
              const toss = await loadTossPayments(clientKey!);
              const payment = toss.payment({ customerKey });
              const origin = window.location.origin;
              await payment.requestPayment({
                method: "CARD",
                amount: { currency: "KRW", value: order.amount },
                orderId: order.orderId,
                orderName: order.orderName,
                customerName,
                successUrl: `${origin}/deals/${contractId}/pay/success`,
                failUrl: `${origin}/deals/${contractId}/pay/fail`,
              });
            } catch (e) {
              setError(e instanceof Error ? e.message : "결제창을 열지 못했어요. 다시 시도해 주세요.");
            }
          })
        }
        className="inline-flex h-12 w-full items-center justify-center rounded-md bg-brand px-6 text-[0.95rem] font-semibold text-brand-foreground hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "결제창을 여는 중…" : "결제하기"}
      </button>
      {!clientKey && <p className="mt-2 text-sm text-red-700">결제 키가 설정되지 않았어요. 관리자에게 알려 주세요.</p>}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
