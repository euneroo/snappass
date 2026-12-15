"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ShownStatus } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { ownerAction } from "./actions";

const CONFIRM: Record<"close" | "cancel" | "delete", { label: string; text: string; done: string }> = {
  close: { label: "마감하기", text: "지금 마감할까요? 남은 지원은 모두 거절되고 지원자에게 알림이 가요.", done: "closed" },
  cancel: { label: "취소하기", text: "프로젝트를 취소할까요? 남은 지원은 거절되고, 되돌릴 수 없어요.", done: "cancelled" },
  delete: { label: "삭제하기", text: "프로젝트를 지울까요? 목록과 상세에서 사라지고, 되돌릴 수 없어요.", done: "deleted" },
};

// 작가가 자기 프로젝트에 하는 일: 지원자 보기, 수정, 마감, 취소, 삭제 (화면 설계 5장)
// 삭제는 지원이 0명일 때만, 취소는 지원이 있을 때만 보인다 (PRJ-11)
export function OwnerActions({
  projectId,
  status,
  applicants,
  layout = "row",
  dealId = null,
}: {
  projectId: string;
  status: ShownStatus;
  applicants: number;
  layout?: "row" | "stack";
  dealId?: string | null;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState<"close" | "cancel" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const open = status === "recruiting" || status === "upcoming";
  const stack = layout === "stack";
  const small = cn(
    "inline-flex items-center justify-center rounded-md border border-zinc-300 bg-white text-sm hover:border-zinc-900",
    stack ? "h-11" : "h-9 px-3",
  );

  const kinds: ("close" | "cancel" | "delete")[] = [];
  if (status === "recruiting") kinds.push("close");
  if (open || status === "closed") kinds.push(applicants > 0 ? "cancel" : "delete");
  // 모집 마감(직접 마감·기간 끝)은 지원이 있었으면 이미 끝난 상태라 취소할 일이 없다
  const visible = status === "closed" ? kinds.filter((k) => k === "delete") : kinds;

  return (
    // 휴대폰 줄 모양: 큰 버튼(거래·지원자)은 한 줄 전체, 수정·마감·취소·삭제는 아래에 같은 폭으로 나란히
    <div className={cn("gap-2", stack ? "flex flex-col" : "grid grid-cols-3 md:flex md:flex-wrap md:items-center md:justify-end")}>
      {dealId && (
        <Link
          href={`/deals/${dealId}`}
          className={
            stack
              ? "inline-flex h-12 items-center justify-center rounded-md bg-brand text-[0.95rem] font-semibold text-brand-foreground hover:bg-brand/90"
              : "col-span-3 inline-flex h-10 items-center justify-center rounded-md bg-brand px-3 text-sm font-semibold text-brand-foreground hover:bg-brand/90 md:h-9"
          }
        >
          거래 보기
        </Link>
      )}
      {applicants > 0 || open ? (
        <Link
          href={`/me/projects/${projectId}/applications`}
          className={cn(
            stack
              ? "inline-flex h-12 items-center justify-center rounded-md bg-brand text-[0.95rem] font-semibold text-brand-foreground hover:bg-brand/90"
              : cn(small, "col-span-3 h-10 md:h-9"),
          )}
        >
          지원자 보기 ({applicants}명)
        </Link>
      ) : null}
      {open && (
        <Link href={`/projects/${projectId}/edit`} className={small}>
          수정
        </Link>
      )}
      {visible.map((k) => (
        <button key={k} type="button" onClick={() => setAsking(k)} className={small}>
          {CONFIRM[k].label}
        </button>
      ))}

      {asking && (
        <div role="alertdialog" aria-labelledby={`ask-${projectId}`} className="col-span-3 basis-full rounded-md border border-zinc-900 bg-white p-4 text-left">
          <p id={`ask-${projectId}`} className="text-[0.95rem] leading-relaxed">
            {CONFIRM[asking].text}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" onClick={() => setAsking(null)} className="h-10 rounded-md border border-zinc-300 px-4 text-sm">
              그만두기
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const r = await ownerAction(asking, projectId);
                  if (r.error) {
                    setError(r.error);
                    setAsking(null);
                    return;
                  }
                  setAsking(null);
                  router.push(`/me/projects?done=${CONFIRM[asking].done}`);
                  router.refresh();
                })
              }
              className="h-10 rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {pending ? "처리하는 중…" : CONFIRM[asking].label}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="col-span-3 basis-full text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
