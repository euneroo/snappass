"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { respondToOffer } from "./actions";

// 바뀐 조건 동의·거부 버튼 (유저플로우 3-3)
export function OfferResponse({ applicationId }: { applicationId: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState<"agree" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const go = (agree: boolean) =>
    startTransition(async () => {
      const r = await respondToOffer(applicationId, agree);
      if (r.error) return setError(r.error);
      setAsking(null);
      router.push(`/me/applications?done=${agree ? "agreed" : "declined"}`);
      router.refresh();
    });

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-zinc-100 pt-4">
      {asking ? (
        <div role="alertdialog" aria-label="응답 확인" className="rounded-md border border-zinc-900 p-4">
          <p className="text-[0.95rem] leading-relaxed">
            {asking === "agree"
              ? "바뀐 조건에 동의할까요? 바로 계약서가 만들어져요."
              : "바뀐 조건을 거부할까요? 이 지원은 끝나고, 프로젝트는 다시 모집 중이 돼요."}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" onClick={() => setAsking(null)} className="h-10 rounded-md border border-zinc-300 px-4 text-sm">그만두기</button>
            <button
              type="button"
              disabled={pending}
              onClick={() => go(asking === "agree")}
              className="h-10 rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {pending ? "처리하는 중…" : asking === "agree" ? "동의하기" : "거부하기"}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setAsking("decline")} className="h-11 rounded-md border border-zinc-300 px-4 text-sm hover:border-zinc-900">
            거부하기
          </button>
          <button type="button" onClick={() => setAsking("agree")} className="h-11 rounded-md bg-brand px-5 text-sm font-semibold text-brand-foreground hover:bg-brand/90">
            동의하기
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
