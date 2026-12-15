"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { won } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  approveCompletion,
  cancelDeal,
  requestRevision,
  shareOriginals,
  signContract,
  submitDelivery,
  writeReview,
  type DealResult,
} from "./actions";

const primary =
  "inline-flex h-12 items-center justify-center rounded-md bg-brand px-6 text-[0.95rem] font-semibold text-brand-foreground hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex h-12 items-center justify-center rounded-md border border-zinc-300 bg-white px-5 text-[0.95rem] hover:border-zinc-900";
const field =
  "w-full rounded-md border border-input bg-white px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

// 서버 함수를 부르고, 성공하면 ?done= 으로 같은 화면을 새로 그린다
function useDealAction(contractId: string) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<DealResult>, done: string, to?: string) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (r.error) return setError(r.error);
      router.push(to ?? `/deals/${contractId}?done=${done}`);
      router.refresh();
    });
  return { pending, error, run };
}

function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="mt-3 text-sm text-red-700">
      {error}
    </p>
  ) : null;
}

// 서명 (CTR-02): 체크박스 동의 후 서명
export function SignBox({ contractId }: { contractId: string }) {
  const [agreed, setAgreed] = useState(false);
  const { pending, error, run } = useDealAction(contractId);
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.95rem]">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="size-5 accent-[var(--brand)]" />
        아래 계약서 내용을 확인했고 동의해요
      </label>
      <button
        type="button"
        disabled={!agreed || pending}
        onClick={() => run(() => signContract(contractId, agreed), "signed")}
        className={cn(primary, "mt-3")}
      >
        {pending ? "서명하는 중…" : "서명하기"}
      </button>
      <ErrorLine error={error} />
    </div>
  );
}

// 서명 전 거래 취소 (CTR-04)
export function CancelDealLink({ contractId, projectId, isEditor }: { contractId: string; projectId: string; isEditor: boolean }) {
  const [asking, setAsking] = useState(false);
  const { pending, error, run } = useDealAction(contractId);
  if (!asking) {
    return (
      <p className="mt-4 text-sm text-zinc-600">
        양측이 서명하기 전에는 거래를 취소할 수 있어요.{" "}
        <button type="button" onClick={() => setAsking(true)} className="underline underline-offset-4 hover:text-zinc-950">
          거래 취소
        </button>
      </p>
    );
  }
  return (
    <div role="alertdialog" aria-label="거래 취소 확인" className="mt-4 rounded-md border border-zinc-900 p-4">
      <p className="text-[0.95rem] leading-relaxed">
        {isEditor
          ? "거래를 취소할까요? 이 지원은 끝나고, 프로젝트는 다시 모집 중이 돼요."
          : "거래를 취소할까요? 프로젝트도 함께 취소되고 되돌릴 수 없어요."}
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={() => setAsking(false)} className="h-10 rounded-md border border-zinc-300 px-4 text-sm">
          그만두기
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => cancelDeal(contractId, projectId), "cancelled", isEditor ? "/me/applications" : `/deals/${contractId}?done=cancelled`)}
          className="h-10 rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "처리하는 중…" : "거래 취소하기"}
        </button>
      </div>
      <ErrorLine error={error} />
    </div>
  );
}

// 원본 사진 링크 (DLV-00): 처음 보내기, 또는 바꾸기(접어 두었다가 펼침)
export function OriginalsForm({ contractId, current }: { contractId: string; current?: string | null }) {
  const [open, setOpen] = useState(!current);
  const [url, setUrl] = useState(current ?? "");
  const { pending, error, run } = useDealAction(contractId);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm text-zinc-600 underline underline-offset-4 hover:text-zinc-950">
        링크 바꾸기
      </button>
    );
  }
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(() => shareOriginals(contractId, url), "originals");
      }}
      className="flex flex-col gap-3"
    >
      <label className="flex flex-col gap-2 text-sm font-medium">
        원본 사진 드라이브 링크
        <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" placeholder="https://drive.google.com/…" className={cn(field, "h-11")} />
        <span className="text-xs font-normal text-zinc-500">편집자가 열 수 있게 공유 권한을 켜 주세요. 이 링크는 거래하는 두 사람만 봐요.</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "보내는 중…" : current ? "바꾼 링크 보내기" : "원본 링크 보내기"}
        </button>
        {current && (
          <button type="button" onClick={() => setOpen(false)} className="h-11 px-2 text-sm text-zinc-600">
            그만두기
          </button>
        )}
      </div>
      <ErrorLine error={error} />
    </form>
  );
}

// 납품 (DLV-01): 드라이브 링크 + 메시지
export function DeliveryForm({ contractId, round }: { contractId: string; round: number }) {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  const { pending, error, run } = useDealAction(contractId);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(() => submitDelivery(contractId, url, message), "delivered");
      }}
      className="flex flex-col gap-4"
    >
      <label className="flex flex-col gap-2 text-sm font-medium">
        {round}차 결과물 드라이브 링크
        <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" placeholder="https://drive.google.com/…" className={cn(field, "h-11")} />
        <span className="text-xs font-normal text-zinc-500">링크를 받은 사람이 열 수 있게 공유 권한을 켜 주세요.</span>
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        메시지 <span className="text-xs font-normal text-zinc-500">선택</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={2000} className={cn(field, "py-2.5")} />
      </label>
      <div>
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "보내는 중…" : "납품하기"}
        </button>
      </div>
      <ErrorLine error={error} />
    </form>
  );
}

// 검토: 승인 또는 수정 요청 (DLV-02, STL-01)
export function ReviewDelivery({ contractId, left, payout }: { contractId: string; left: number; payout: number }) {
  const [mode, setMode] = useState<"idle" | "approve" | "revise">("idle");
  const [text, setText] = useState("");
  const { pending, error, run } = useDealAction(contractId);

  if (mode === "approve") {
    return (
      <div role="alertdialog" aria-label="승인 확인" className="rounded-md border border-zinc-900 p-4">
        <p className="text-[0.95rem] leading-relaxed">
          승인하면 거래가 끝나고 편집자에게 수수료 10%를 뺀 <strong className="tabular-nums">{won(payout)}</strong>이 정산돼요. 되돌릴 수 없어요.
        </p>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={() => setMode("idle")} className="h-11 rounded-md border border-zinc-300 px-4 text-sm">그만두기</button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => approveCompletion(contractId), "approved")}
            className="h-11 rounded-md bg-brand px-5 text-sm font-semibold text-brand-foreground disabled:opacity-60"
          >
            {pending ? "처리하는 중…" : "승인하기"}
          </button>
        </div>
        <ErrorLine error={error} />
      </div>
    );
  }
  if (mode === "revise") {
    return (
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          run(() => requestRevision(contractId, text), "revision");
        }}
        className="flex flex-col gap-3"
      >
        <label className="flex flex-col gap-2 text-sm font-medium">
          수정할 내용 <span className="text-xs font-normal text-zinc-500">남은 수정 {left}회</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={2000} className={cn(field, "py-2.5")} />
        </label>
        <div className="flex gap-2">
          <button type="button" onClick={() => setMode("idle")} className={secondary}>그만두기</button>
          <button type="submit" disabled={pending} className={primary}>{pending ? "보내는 중…" : "수정 요청 보내기"}</button>
        </div>
        <ErrorLine error={error} />
      </form>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => setMode("approve")} className={primary}>승인하기</button>
      {left > 0 ? (
        <button type="button" onClick={() => setMode("revise")} className={secondary}>
          수정 요청하기 (남은 {left}회)
        </button>
      ) : (
        <span className="text-sm text-zinc-600">수정 요청 횟수를 다 썼어요.</span>
      )}
    </div>
  );
}

// 리뷰 (REV-02): 별점, 태그, 글
export function ReviewForm({ contractId, tags }: { contractId: string; tags: string[] }) {
  const [rating, setRating] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [content, setContent] = useState("");
  const { pending, error, run } = useDealAction(contractId);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(() => writeReview(contractId, rating, content, picked), "reviewed");
      }}
      className="flex flex-col gap-4"
    >
      <fieldset>
        <legend className="mb-2 text-sm font-medium">별점</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={rating === n}
              aria-label={`${n}점`}
              onClick={() => setRating(n)}
              className={cn(
                "size-11 rounded-md border text-base font-semibold tabular-nums",
                n <= rating ? "border-brand bg-brand text-brand-foreground" : "border-zinc-300 bg-white text-zinc-700",
              )}
            >
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">좋았던 점 (여러 개)</legend>
        <div className="flex flex-wrap gap-2">
          {tags.map((t) => {
            const on = picked.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => setPicked((p) => (on ? p.filter((x) => x !== t) : [...p, t]))}
                className={cn("h-10 rounded-md border px-3 text-sm", on ? "border-brand bg-brand/5 font-semibold text-brand" : "border-zinc-300 bg-white")}
              >
                {t}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="flex flex-col gap-2 text-sm font-medium">
        리뷰 <span className="text-xs font-normal text-zinc-500">한 번 쓰면 고칠 수 없어요. 2,000자까지</span>
        <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={4} maxLength={2000} className={cn(field, "py-2.5")} />
      </label>
      <div>
        <button type="submit" disabled={pending} className={primary}>{pending ? "보내는 중…" : "리뷰 남기기"}</button>
      </div>
      <ErrorLine error={error} />
    </form>
  );
}
