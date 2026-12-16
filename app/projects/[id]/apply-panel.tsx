"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { netOf, won } from "@/lib/money";
import type { ShownStatus } from "@/lib/labels";
import { applyToProject } from "../actions";

const primary =
  "inline-flex h-12 w-full items-center justify-center rounded-md bg-brand px-5 text-[0.95rem] font-semibold text-brand-foreground hover:bg-brand/90 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-600";
const field =
  "w-full rounded-md border border-input bg-white px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

// 상세 오른쪽 상자의 지원 버튼과 지원서 (화면 설계 4장, APP-02~08)
export function ApplyPanel({
  project,
  viewer,
  status,
  startDay,
  applied,
  available,
}: {
  project: { id: string; budget: number; work_days: number; revision_limit: number; difficulty: string };
  viewer: "guest" | "client" | "editor";
  status: ShownStatus;
  startDay: string;
  applied: boolean;
  available: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (viewer === "client") return null;
  if (status !== "recruiting" && status !== "upcoming") {
    return <p className="text-[0.95rem] text-zinc-700">모집이 끝난 프로젝트예요.</p>;
  }
  if (viewer === "guest") {
    return (
      <Link href={`/login?next=/projects/${project.id}`} className={primary}>
        지원하기
      </Link>
    );
  }
  if (applied) {
    return (
      <>
        <Link href="/me/applications" className={primary}>
          내 지원 현황 보기
        </Link>
        <p className="text-sm text-zinc-600">이미 지원한 프로젝트예요.</p>
      </>
    );
  }
  if (status === "upcoming") {
    return (
      <>
        <button disabled className={primary}>지원하기</button>
        <p className="text-sm text-zinc-600">모집 시작일({startDay})에 열립니다.</p>
      </>
    );
  }
  if (!available) {
    return (
      <>
        <button disabled className={primary}>지원하기</button>
        <p className="text-sm text-zinc-600">
          작업 가능을 켜야 지원할 수 있어요.{" "}
          <Link href="/me" className="font-semibold text-brand underline underline-offset-4">내 프로필</Link>
        </p>
      </>
    );
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={primary}>
        지원하기
      </button>
    );
  }
  return <ApplyForm project={project} onCancel={() => setOpen(false)} />;
}

function ApplyForm({
  project,
  onCancel,
}: {
  project: { id: string; budget: number; work_days: number; revision_limit: number; difficulty: string };
  onCancel: () => void;
}) {
  const [state, action, pending] = useActionState(applyToProject.bind(null, project.id), undefined);
  const [amount, setAmount] = useState(project.budget.toLocaleString("ko-KR"));
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const amountNum = Number(amount.replaceAll(",", "")) || 0;
  const over = amountNum > project.budget;
  const under = amountNum > 0 && amountNum < project.budget;

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!confirming) return setConfirming(true);
      }}
      className="flex flex-col gap-4 border-t border-zinc-200 pt-4"
    >
      <p className="text-sm leading-relaxed text-zinc-700 tabular-nums">
        총액 {won(project.budget)}, 예상 수령액 {won(netOf(amountNum || project.budget))}
        <br />
        수정 {project.revision_limit}회, 난이도 {project.difficulty === "hard" ? "까다로움" : "보통"}
      </p>

      <label className="flex flex-col gap-2 text-sm font-medium">
        소개
        <textarea name="message" rows={5} maxLength={3000} placeholder="비슷한 작업 경험, 보정 방향, 일정" className={`${field} py-2.5 leading-relaxed`} />
      </label>

      <label className="flex flex-col gap-2 text-sm font-medium">
        희망 금액 (원)
        <input
          name="amount"
          inputMode="numeric"
          value={amount}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, "");
            setAmount(d ? Number(d).toLocaleString("ko-KR") : "");
          }}
          className={`${field} h-11 tabular-nums`}
        />
        {under && <span className="text-xs font-normal text-red-700">공개 예산({won(project.budget)}) 이상이어야 해요.</span>}
      </label>

      {over && (
        <label className="flex flex-col gap-2 text-sm font-medium">
          예산보다 높게 적은 이유
          <textarea name="amount_reason" rows={2} maxLength={1000} className={`${field} py-2.5`} />
        </label>
      )}

      <label className="flex flex-col gap-2 text-sm font-medium">
        작업일 제안 <span className="text-xs font-normal text-zinc-500">선택. 비우면 원본 받은 뒤 {project.work_days}일</span>
        <input name="days" inputMode="numeric" placeholder={String(project.work_days)} className={`${field} h-11 tabular-nums`} />
      </label>

      {state?.error && (
        <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}

      {confirming ? (
        <div role="alertdialog" aria-labelledby="apply-confirm" className="rounded-md border border-zinc-900 bg-white p-4">
          <p id="apply-confirm" className="text-[0.95rem] leading-relaxed">
            작가가 이 금액과 작업일 그대로 수락하면 바로 계약서가 만들어져요. 제출할까요?
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="h-11 flex-1 rounded-md border border-zinc-300 text-sm">
              취소
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                const fd = new FormData(formRef.current!);
                setConfirming(false);
                startTransition(() => action(fd));
              }}
              className="h-11 flex-1 rounded-md bg-brand text-sm font-semibold text-brand-foreground disabled:opacity-60"
            >
              {pending ? "보내는 중…" : "제출하기"}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="h-12 rounded-md px-4 text-sm text-zinc-700 hover:bg-zinc-100">
            접기
          </button>
          <button type="submit" disabled={pending} className={primary}>
            {pending ? "보내는 중…" : "제출하기"}
          </button>
        </div>
      )}
    </form>
  );
}
