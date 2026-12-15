"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { won } from "@/lib/money";
import { acceptApplication, rejectApplication } from "../../actions";

const field =
  "h-11 w-full rounded-md border border-input bg-white px-3 text-base tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

// 지원자 한 명에 대한 수락·거절 (APP-11~13). 수락 칸에는 희망 금액·작업일이 미리 채워진다
export function ApplicantActions({
  projectId,
  applicationId,
  editorName,
  proposedAmount,
  proposedDays,
  budget,
}: {
  projectId: string;
  applicationId: string;
  editorName: string;
  proposedAmount: number;
  proposedDays: number;
  budget: number;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "accept" | "reject">("idle");
  const [amount, setAmount] = useState(proposedAmount.toLocaleString("ko-KR"));
  const [days, setDays] = useState(String(proposedDays));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const amountNum = Number(amount.replaceAll(",", "")) || 0;
  const daysNum = Number(days) || 0;
  const changed = amountNum !== proposedAmount || daysNum !== proposedDays;

  const run = (fn: () => Promise<{ error?: string }>, done: string) =>
    startTransition(async () => {
      const r = await fn();
      if (r.error) return setError(r.error);
      router.push(`/me/projects/${projectId}/applications?done=${done}`);
      router.refresh();
    });

  if (mode === "idle") {
    return (
      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-zinc-100 pt-4">
        <button type="button" onClick={() => setMode("reject")} className="h-11 rounded-md border border-zinc-300 px-4 text-sm hover:border-zinc-900">
          거절하기
        </button>
        <button type="button" onClick={() => setMode("accept")} className="h-11 rounded-md bg-brand px-5 text-sm font-semibold text-brand-foreground hover:bg-brand/90">
          수락하기
        </button>
      </div>
    );
  }

  if (mode === "reject") {
    return (
      <div role="alertdialog" aria-label="거절 확인" className="mt-5 rounded-md border border-zinc-900 p-4">
        <p className="text-[0.95rem]">{editorName} 님의 지원을 거절할까요? 편집자에게 알림이 가요.</p>
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={() => setMode("idle")} className="h-10 rounded-md border border-zinc-300 px-4 text-sm">그만두기</button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => rejectApplication(applicationId), "rejected")}
            className="h-10 rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {pending ? "처리하는 중…" : "거절하기"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div role="alertdialog" aria-label="수락 확인" className="mt-5 rounded-md border border-zinc-900 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm font-medium">
          합의 금액 (원)
          <input
            inputMode="numeric"
            value={amount}
            onChange={(e) => {
              const d = e.target.value.replace(/\D/g, "");
              setAmount(d ? Number(d).toLocaleString("ko-KR") : "");
            }}
            className={field}
          />
          {amountNum > 0 && amountNum < budget && (
            <span className="text-xs font-normal text-red-700">공개 예산({won(budget)})보다 낮출 수 없어요.</span>
          )}
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          작업일 (원본 받은 뒤)
          <input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} className={field} />
        </label>
      </div>
      <p className="mt-4 text-[0.95rem] leading-relaxed">
        {changed
          ? "조건을 바꿔 수락해요. 편집자가 동의하면 계약서가 만들어져요."
          : "희망 조건 그대로 수락해요. 바로 계약서가 만들어져요."}{" "}
        <strong>나머지 지원은 자동으로 거절되고 되돌릴 수 없어요.</strong>
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={() => setMode("idle")} className="h-11 rounded-md border border-zinc-300 px-4 text-sm">그만두기</button>
        <button
          type="button"
          disabled={pending || amountNum < budget || daysNum < 1}
          onClick={() => run(() => acceptApplication(applicationId, amountNum, daysNum), "accepted")}
          className="h-11 rounded-md bg-brand px-5 text-sm font-semibold text-brand-foreground disabled:opacity-60"
        >
          {pending ? "처리하는 중…" : "이 조건으로 수락하기"}
        </button>
      </div>
    </div>
  );
}
