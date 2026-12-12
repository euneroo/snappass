"use client";

import { useState, useTransition } from "react";
import type { Estimate, EstimateInput } from "@/lib/ai-estimate";
import { won } from "@/lib/money";
import { estimateProject } from "./ai-actions";

// 등록 3단계의 AI 견적 상자 (화면 설계 5장 "3단계 자세히" 1, AI-01·02·05)
export function AiEstimateBox({
  readInput,
  rate,
  onApply,
}: {
  readInput: () => EstimateInput | string; // 문자열이면 아직 견적을 볼 수 없는 이유
  rate: number; // 급한 작업 할증 비율 (0, 0.2, 0.5)
  onApply: (amount: number) => void;
}) {
  const [result, setResult] = useState<{ id: string; estimate: Estimate } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const [pending, start] = useTransition();

  const withSurcharge = (total: number) => (rate > 0 ? Math.ceil((total * (1 + rate)) / 1000) * 1000 : total);

  function ask() {
    const input = readInput();
    if (typeof input === "string") return setError(input);
    setError(null);
    setApplied(false);
    start(async () => {
      const r = await estimateProject(input);
      if (r.ok) setResult({ id: r.id, estimate: r.estimate });
      else setError(r.error);
    });
  }

  const total = result?.estimate.total ?? 0;
  const apply = withSurcharge(total);

  return (
    <section aria-labelledby="ai-title" className="rounded-md border border-zinc-300 bg-white p-4 sm:p-5">
      {result && <input type="hidden" name="ai_estimate_id" value={result.id} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="ai-title" className="font-semibold">
            AI 견적
          </h2>
          <p className="mt-0.5 text-sm text-zinc-600">설명, 촬영 종류, 작업과 수량, 난이도를 보고 작업별 금액과 근거를 알려 드려요.</p>
        </div>
        <button
          type="button"
          onClick={ask}
          disabled={pending}
          className="h-10 rounded-md border border-zinc-900 px-4 text-sm font-semibold hover:bg-zinc-50 disabled:opacity-60"
        >
          {pending ? "견적 내는 중…" : result ? "다시 견적 보기" : "AI 견적 보기"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-4" aria-live="polite">
          <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
            {result.estimate.items.map((i) => (
              <li key={i.work_type} className="flex flex-col gap-1 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">{i.name}</span>
                  <span className="tabular-nums">
                    <span className="text-sm text-zinc-500">
                      {i.unit}당 {won(i.unit_price)} × {i.quantity.toLocaleString("ko-KR")}
                      {i.unit} ={" "}
                    </span>
                    <span className="font-semibold">{won(i.amount)}</span>
                  </span>
                </div>
                <p className="text-sm text-zinc-700">{i.description}</p>
                <p className="text-sm text-zinc-500">근거 · {i.basis}</p>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="tabular-nums">
              <span className="text-sm text-zinc-600">합계 </span>
              <span className="text-lg font-bold">{won(total)}</span>
              {rate > 0 && (
                <span className="text-sm text-zinc-600">
                  {" "}
                  · 급한 작업 할증 +{rate * 100}% 적용 {won(apply)}
                </span>
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                onApply(apply);
                setApplied(true);
              }}
              className="h-10 rounded-md bg-brand px-4 text-sm font-semibold text-brand-foreground hover:bg-brand/90"
            >
              {applied ? "예산에 넣었어요" : "예산에 반영"}
            </button>
          </div>
          {result.estimate.note && <p className="mt-3 text-sm text-zinc-600">{result.estimate.note}</p>}
          <p className="mt-2 text-xs text-zinc-500">AI가 낸 참고용 견적이에요. 예산은 직접 바꿀 수 있어요.</p>
        </div>
      )}
    </section>
  );
}
