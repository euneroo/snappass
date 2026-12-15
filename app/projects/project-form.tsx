"use client";

import { startTransition, useActionState, useMemo, useRef, useState } from "react";
import { DIFFICULTY_EXAMPLES, DIFFICULTY_OPTIONS, SHOOT_TYPE_OPTIONS, WORK_TYPE_OPTIONS } from "@/lib/labels";
import { PER_DAY, standardDays, surchargeRate, won, type Difficulty } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { FormState } from "./actions";
import { AiEstimateBox } from "./ai-estimate-box";

export type ProjectFormValues = {
  title: string;
  shoot_type: string;
  description: string;
  works: { work_type: string; quantity: number }[];
  difficulty: Difficulty;
  revision_limit: number;
  allow_portfolio: boolean;
  work_days: number | null;
  budget: number | null;
  recruit_start: string;
  recruit_end: string;
};

const STEPS = ["기본 정보", "작업", "견적·일정"] as const;
const field = "h-11 w-full rounded-md border border-input bg-white px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:bg-zinc-100 disabled:text-zinc-500 md:text-sm";

// 프로젝트 등록·수정 3단계 (화면 설계 5장, PRJ-02). 단계를 오가도 입력이 남도록 세 단계를 한 폼에 두고 숨기기만 한다
export function ProjectForm({
  action,
  initial,
  today,
  mode,
  locked = false,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  initial: ProjectFormValues;
  today: string;
  mode: "create" | "edit";
  locked?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [localError, setLocalError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // 표준 작업일·할증 미리 계산에 쓰는 값만 상태로 둔다
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(initial.works.map((w) => [w.work_type, String(w.quantity)])),
  );
  const [picked, setPicked] = useState<string[]>(initial.works.map((w) => w.work_type));
  const [difficulty, setDifficulty] = useState<Difficulty>(initial.difficulty);
  const [workDays, setWorkDays] = useState<string>(initial.work_days ? String(initial.work_days) : "");
  const [budget, setBudget] = useState<string>(initial.budget ? initial.budget.toLocaleString("ko-KR") : "");
  const [workDaysTouched, setWorkDaysTouched] = useState(initial.work_days != null);

  const works = useMemo(
    () => picked.map((t) => ({ work_type: t, quantity: Number(qty[t] || 0) })).filter((w) => w.quantity > 0),
    [picked, qty],
  );
  const std = standardDays(works, difficulty);
  const shownWorkDays = workDaysTouched ? workDays : String(std);
  const rate = surchargeRate(Number(shownWorkDays), std);
  const budgetNum = Number(budget.replaceAll(",", "")) || 0;
  const suggested = budgetNum ? Math.ceil((budgetNum * (1 + rate)) / 1000) * 1000 : null;

  // 서버가 오류를 돌려주면 그 단계로 옮긴다 (렌더 중 한 번만)
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state?.step) setStep(state.step);
  }
  const shownStep = step;
  const error = localError ?? state?.error ?? null;

  function next() {
    const fd = new FormData(formRef.current!);
    if (step === 1) {
      if (String(fd.get("title") ?? "").trim().length < 2) return setLocalError("제목은 2자 이상 적어 주세요.");
      if (!locked && !fd.get("shoot_type")) return setLocalError("촬영 종류를 골라 주세요.");
      if (String(fd.get("description") ?? "").trim().length < 10) return setLocalError("설명은 10자 이상 적어 주세요.");
    }
    if (step === 2 && !locked && works.length === 0) return setLocalError("맡길 작업을 하나 이상 고르고 수량을 적어 주세요.");
    setLocalError(null);
    setStep((s) => (s < 3 ? ((s + 1) as 2 | 3) : s));
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (shownStep < 3) return next();
        const fd = new FormData(e.currentTarget);
        if (!workDaysTouched) fd.set("work_days", String(std));
        setLocalError(null);
        setStep(3);
        startTransition(() => formAction(fd));
      }}
      className="mt-8"
    >
      <ol className="flex gap-6 border-b border-zinc-200 text-sm" aria-label="등록 단계">
        {STEPS.map((label, i) => {
          const n = (i + 1) as 1 | 2 | 3;
          const current = n === shownStep;
          return (
            <li key={label}>
              <button
                type="button"
                onClick={() => n < shownStep && setStep(n)}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "-mb-px flex min-h-11 items-center gap-2 border-b-2 pb-1",
                  current ? "border-brand font-semibold text-brand" : "border-transparent text-zinc-500",
                  n < shownStep && "text-zinc-800 hover:text-zinc-950",
                )}
              >
                <span className="tabular-nums">{n}</span> {label}
              </button>
            </li>
          );
        })}
      </ol>

      {locked && (
        <p className="mt-6 rounded-md border border-zinc-300 bg-white px-4 py-3 text-[0.95rem] leading-relaxed text-zinc-800">
          지원이 들어와 조건은 바꿀 수 없어요. 조건을 바꾸려면 취소하고 새로 등록해 주세요.
        </p>
      )}

      {/* 1단계 */}
      <section className={cn("mt-8 flex flex-col gap-6", shownStep !== 1 && "hidden")}>
        <Field label="제목" htmlFor="title" hint="2~80자">
          <input id="title" name="title" defaultValue={initial.title} maxLength={80} className={field} />
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">촬영 종류</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SHOOT_TYPE_OPTIONS.map((o) => (
              <label
                key={o.value}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-zinc-300 bg-white px-3 text-sm has-checked:border-brand has-checked:bg-brand/5",
                  locked && "cursor-not-allowed opacity-60",
                )}
              >
                <input type="radio" name="shoot_type" value={o.value} defaultChecked={initial.shoot_type === o.value} disabled={locked} className="accent-[var(--brand)]" />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="설명" htmlFor="description" hint="10~5,000자. 원하는 보정 방향, 참고할 점">
          <textarea
            id="description"
            name="description"
            defaultValue={initial.description}
            rows={7}
            maxLength={5000}
            className="w-full rounded-md border border-input bg-white px-3 py-2.5 text-base leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          />
        </Field>
        <p className="text-sm leading-relaxed text-zinc-600">원본 사진은 여기에 올리지 않아요. 결제가 끝나면 거래 화면에서 드라이브 링크로 편집자에게 보내요.</p>
      </section>

      {/* 2단계 */}
      <section className={cn("mt-8 flex flex-col gap-7", shownStep !== 2 && "hidden")}>
        <fieldset disabled={locked}>
          <legend className="mb-2 text-sm font-medium">맡길 작업과 수량</legend>
          <div className="flex flex-col divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
            {WORK_TYPE_OPTIONS.map((o) => {
              const on = picked.includes(o.value);
              return (
                <div key={o.value} className="flex min-h-14 items-center gap-3 px-4">
                  <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-[0.95rem]">
                    <input
                      type="checkbox"
                      name="works"
                      value={o.value}
                      checked={on}
                      onChange={(e) =>
                        setPicked((p) => (e.target.checked ? [...p, o.value] : p.filter((x) => x !== o.value)))
                      }
                      className="size-4 accent-[var(--brand)]"
                    />
                    {o.label}
                    <span className="text-xs text-zinc-500">
                      하루 {PER_DAY[o.value].normal}
                      {o.value === "reels" ? "편" : "장"} 기준
                    </span>
                  </label>
                  {on && (
                    <div className="flex items-center gap-1.5">
                      <input
                        name={`qty_${o.value}`}
                        inputMode="numeric"
                        aria-label={`${o.label} 수량`}
                        value={qty[o.value] ?? ""}
                        onChange={(e) => setQty((q) => ({ ...q, [o.value]: e.target.value.replace(/\D/g, "") }))}
                        className={cn(field, "h-10 w-24 text-right tabular-nums")}
                      />
                      <span className="text-sm text-zinc-600">{o.value === "reels" ? "편" : "장"}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>

        <fieldset disabled={locked}>
          <legend className="mb-2 text-sm font-medium">난이도</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {DIFFICULTY_OPTIONS.map((o) => (
              <label
                key={o.value}
                className="flex cursor-pointer flex-col gap-1 rounded-md border border-zinc-300 bg-white px-4 py-3 has-checked:border-brand has-checked:bg-brand/5"
              >
                <span className="flex items-center gap-2 text-[0.95rem] font-semibold">
                  <input
                    type="radio"
                    name="difficulty"
                    value={o.value}
                    checked={difficulty === o.value}
                    onChange={() => setDifficulty(o.value)}
                    className="accent-[var(--brand)]"
                  />
                  {o.label}
                </span>
                <span className="text-sm leading-relaxed text-zinc-600">
                  {(picked.length ? picked : ["retouch"])
                    .map((t) => DIFFICULTY_EXAMPLES[t][o.value])
                    .join(" / ")}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="수정 횟수" htmlFor="revision_limit" hint="기본 2회, 0~10회">
            <input id="revision_limit" name="revision_limit" type="number" min={0} max={10} defaultValue={initial.revision_limit} disabled={locked} className={field} />
          </Field>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 self-end text-[0.95rem]">
            <input type="checkbox" name="allow_portfolio" defaultChecked={initial.allow_portfolio} disabled={locked} className="size-4 accent-[var(--brand)]" />
            편집자가 포트폴리오에 써도 돼요
          </label>
        </div>
      </section>

      {/* 3단계 */}
      <section className={cn("mt-8 flex flex-col gap-6", shownStep !== 3 && "hidden")}>
        {mode === "create" && !locked && (
          <AiEstimateBox
            rate={rate}
            onApply={(n) => setBudget(n.toLocaleString("ko-KR"))}
            readInput={() => {
              const fd = new FormData(formRef.current!);
              const description = String(fd.get("description") ?? "").trim();
              const shoot = String(fd.get("shoot_type") ?? "");
              if (!shoot) return "1단계에서 촬영 종류를 골라야 견적을 볼 수 있어요.";
              if (description.length < 10) return "1단계 설명을 10자 이상 적어야 견적을 볼 수 있어요.";
              if (!works.length) return "2단계에서 작업과 수량을 골라야 견적을 볼 수 있어요.";
              return { shoot_type: shoot as "ceremony", description, difficulty, works: works as { work_type: "retouch"; quantity: number }[] };
            }}
          />
        )}
        <div className="rounded-md border border-zinc-200 bg-white px-4 py-3 text-[0.95rem]">
          <p>
            <span className="font-semibold">표준 작업일 {std}일</span>
            <span className="text-zinc-600">
              {" "}— {works.length
                ? works
                    .map((w) => `${WORK_TYPE_OPTIONS.find((o) => o.value === w.work_type)?.label} ${w.quantity}${w.work_type === "reels" ? "편" : "장"} ÷ 하루 ${PER_DAY[w.work_type][difficulty]}`)
                    .join(" + ")
                : "작업을 고르면 계산해요"}
            </span>
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="작업일 (원본 받은 뒤 며칠)" htmlFor="work_days" hint="기본값은 표준 작업일">
            <input
              id="work_days"
              name="work_days"
              inputMode="numeric"
              value={shownWorkDays}
              disabled={locked}
              onChange={(e) => {
                setWorkDaysTouched(true);
                setWorkDays(e.target.value.replace(/\D/g, ""));
              }}
              className={cn(field, "tabular-nums")}
            />
          </Field>
          <Field label="공개 예산 (원)" htmlFor="budget" hint="편집자는 이 금액 이상으로만 지원해요">
            <input
              id="budget"
              name="budget"
              inputMode="numeric"
              value={budget}
              disabled={locked}
              onChange={(e) => {
                const d = e.target.value.replace(/\D/g, "");
                setBudget(d ? Number(d).toLocaleString("ko-KR") : "");
              }}
              className={cn(field, "tabular-nums")}
            />
          </Field>
        </div>

        {!locked && rate > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-status-progress-foreground/30 bg-status-progress px-4 py-3 text-[0.95rem] text-status-progress-foreground">
            <span>
              표준보다 짧아요. 할증 +{rate * 100}%를 권해요
              {suggested ? ` (추천 예산 ${won(suggested)})` : ""}.
            </span>
            {suggested && (
              <button type="button" onClick={() => setBudget(suggested.toLocaleString("ko-KR"))} className="h-9 rounded-md border border-current px-3 text-sm font-semibold">
                추천 예산 넣기
              </button>
            )}
          </div>
        )}

        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="모집 시작일" htmlFor="recruit_start" hint="오늘보다 뒤면 모집 예정으로 시작해요">
            <input id="recruit_start" name="recruit_start" type="date" min={mode === "create" ? today : undefined} defaultValue={initial.recruit_start} disabled={locked || mode === "edit"} className={field} />
          </Field>
          <Field label="모집 마감일" htmlFor="recruit_end" hint={locked ? "검토 중인 지원이 없을 때만 바꿀 수 있어요" : "이날 밤 12시에 마감해요"}>
            <input id="recruit_end" name="recruit_end" type="date" min={today} defaultValue={initial.recruit_end} className={field} />
          </Field>
        </div>
        {mode === "edit" && <input type="hidden" name="recruit_start" value={initial.recruit_start} />}
      </section>

      {error && (
        <p role="alert" className="mt-8 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-[0.95rem] text-red-800">
          {error}
        </p>
      )}

      <div className="mt-8 flex items-center justify-between gap-3 border-t border-zinc-200 pt-6">
        {shownStep > 1 ? (
          <button type="button" onClick={() => setStep((s) => (s - 1) as 1 | 2)} className="h-12 rounded-md px-4 text-[0.95rem] text-zinc-700 hover:bg-zinc-200/60">
            이전
          </button>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={pending}
          className="h-12 rounded-md bg-brand px-6 text-[0.95rem] font-semibold text-brand-foreground hover:bg-brand/90 disabled:opacity-60"
        >
          {shownStep < 3 ? "다음" : pending ? "저장하는 중…" : mode === "create" ? "등록하기" : "저장하기"}
        </button>
      </div>
    </form>
  );
}

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}
