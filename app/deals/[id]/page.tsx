import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice, PageShell } from "@/components/page-shell";
import { StatusBadge } from "@/components/project-bits";
import { requireMe } from "@/lib/auth";
import { deadlineLabel, monthDay, dueAtOf } from "@/lib/dates";
import { BUSINESS_TYPE_OPTIONS, labelOf, WORK_TYPE_OPTIONS, type ShownStatus } from "@/lib/labels";
import { won } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { CancelDealLink, DeliveryForm, OriginalsForm, ReviewDelivery, ReviewForm, SignBox } from "./deal-actions";

export const metadata: Metadata = { title: "거래 상세 · 스냅패스" };

type Snapshot = {
  project: { id: string; title: string; shoot_type: string; difficulty: string; works: { work_type: string; quantity: number }[] };
  terms: { amount: number; work_days: number; revision_limit: number; allow_portfolio: boolean; fee_rate: number };
  client: { id: string; name: string; studio_name: string | null; business_type: string };
  editor: { id: string; name: string; business_type: string };
  clauses: string[];
};

const CLIENT_TAGS = ["책임감", "소통", "보정 완성도", "납기 준수"];
const EDITOR_TAGS = ["명확한 요청", "빠른 피드백", "원본 품질"];

const DONE: Record<string, string> = {
  signed: "서명했어요.",
  cancelled: "거래를 취소했어요.",
  paid: "결제가 끝났어요. 이제 원본 사진 링크를 보내 주세요.",
  originals: "원본 링크를 보냈어요. 편집자에게 알림을 보냈어요.",
  delivered: "납품했어요. 작가에게 알림을 보냈어요.",
  revision: "수정 요청을 보냈어요.",
  approved: "승인했어요. 편집자에게 정산됐어요.",
  reviewed: "리뷰를 남겼어요.",
};

const STEPS = ["서명", "결제", "작업", "검토", "완료"] as const;

const fmtTime = (d: string) =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(d));

// 거래 상세 (IA /deals/[id], CTR-01~07, DLV, STL, REV, 화면 설계 6장). 당사자만 볼 수 있다 (RLS)
export default async function DealPage(props: PageProps<"/deals/[id]">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const me = await requireMe(`/deals/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: c } = await supabase.from("contracts").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();

  const [{ data: project }, { data: payments }, { data: deliveries }, { data: reviews }] = await Promise.all([
    supabase.from("projects").select("id, status").eq("id", c.project_id).maybeSingle(),
    supabase.from("payments").select("status, paid_at, amount").eq("contract_id", id).order("created_at", { ascending: false }),
    supabase.from("deliveries").select("*").eq("contract_id", id).order("round", { ascending: true }),
    supabase.from("reviews").select("reviewer_id, rating, content, tags, created_at").eq("contract_id", id),
  ]);

  const s = c.snapshot as Snapshot;
  const isClient = me.id === c.client_id;
  const isEditor = me.id === c.editor_id;
  const paid = (payments ?? []).find((p) => p.status === "paid");
  const projectStatus = (project?.status ?? "contracting") as ShownStatus;
  const cancelled = c.status === "cancelled";
  const badge: ShownStatus = cancelled ? "cancelled" : projectStatus;

  const step = cancelled ? -1 : c.status === "signing" ? 0 : !paid ? 1 : projectStatus === "working" ? 2 : projectStatus === "reviewing" ? 3 : 4;
  const used = (deliveries ?? []).filter((d) => d.revision_requested_at).length;
  const left = Math.max(0, c.revision_limit - used);
  const fee = Math.floor(c.amount * Number(c.fee_rate));
  const dueAt = dueAtOf(paid?.paid_at, c.originals_shared_at, c.work_days);
  const myReview = (reviews ?? []).find((r) => r.reviewer_id === me.id);
  const otherReview = (reviews ?? []).find((r) => r.reviewer_id !== me.id);
  const mySigned = isClient ? c.client_signed_at : c.editor_signed_at;
  const done = typeof sp.done === "string" ? DONE[sp.done] : undefined;
  const failMsg = typeof sp.fail === "string" ? sp.fail : undefined;

  // 지금 할 일 (유저플로우 2-4 작가, 3-4 편집자 표)
  let todo: React.ReactNode;
  if (cancelled) {
    todo = (
      <p className="text-[0.95rem]">
        취소된 거래예요. {c.cancelled_by === c.editor_id ? "편집자" : "작가"}가 {c.cancelled_at ? fmtTime(c.cancelled_at) : ""}에 취소했어요.
      </p>
    );
  } else if (c.status === "signing") {
    todo = (
      <>
        {mySigned ? (
          <p className="text-[0.95rem]">{isClient ? "편집자" : "작가"} 서명을 기다리고 있어요.</p>
        ) : (
          <>
            <p className="mb-2 text-[0.95rem]">아래 계약서를 확인하고 서명해 주세요. 순서는 상관없어요.</p>
            <SignBox contractId={id} />
          </>
        )}
        <CancelDealLink contractId={id} projectId={c.project_id} isEditor={isEditor} />
      </>
    );
  } else if (!paid) {
    todo = isClient ? (
      <div className="flex flex-col items-start gap-2">
        <p className="text-[0.95rem]">계약이 체결됐어요. 결제하면 편집자가 작업을 시작해요.</p>
        <Link href={`/deals/${id}/pay`} className="inline-flex h-12 items-center rounded-md bg-brand px-6 text-[0.95rem] font-semibold text-brand-foreground hover:bg-brand/90">
          {(payments ?? []).some((p) => p.status === "failed") ? "다시 결제하기" : "결제하기"}
        </Link>
      </div>
    ) : (
      <p className="text-[0.95rem]">계약이 체결됐어요. 작가의 결제를 기다리고 있어요.</p>
    );
  } else if (projectStatus === "working" && !c.originals_url) {
    // 원본이 오기 전 (규칙 19-1): 작가는 링크를 보내고, 편집자는 기다린다
    todo = isClient ? (
      <>
        <p className="mb-4 text-[0.95rem]">결제가 끝났어요. 보정할 원본 사진을 드라이브에 올리고 링크를 보내 주세요. 링크가 와야 편집자가 작업을 시작하고, 납기도 링크를 보낸 날부터 {c.work_days}일로 세요.</p>
        <OriginalsForm contractId={id} />
      </>
    ) : (
      <p className="text-[0.95rem]">결제가 끝났어요. 작가가 원본 사진 링크를 보내면 알림이 가요. 링크가 온 날부터 납기 {c.work_days}일을 세요.</p>
    );
  } else if (projectStatus === "working") {
    todo = isEditor ? (
      <>
        <p className="mb-4 text-[0.95rem]">
          {dueAt && <>납기 {deadlineLabel(dueAt).replace("마감일 지남", "납기 지남")}. </>}
          {used > 0 ? "수정 요청을 반영해 다시 납품해 주세요." : "작업이 끝나면 드라이브 링크로 납품해 주세요."}
        </p>
        <DeliveryForm contractId={id} round={(deliveries?.length ?? 0) + 1} />
      </>
    ) : (
      <p className="text-[0.95rem]">편집자가 작업하고 있어요.{dueAt && <> 납기 {monthDay(dueAt)}까지.</>}</p>
    );
  } else if (projectStatus === "reviewing") {
    todo = isClient ? (
      <>
        <p className="mb-4 text-[0.95rem]">{deliveries?.length}차 결과물이 도착했어요. 링크를 열어 확인해 주세요.</p>
        <ReviewDelivery contractId={id} left={left} payout={c.amount - fee} />
      </>
    ) : (
      <p className="text-[0.95rem]">작가가 결과물을 검토하고 있어요.</p>
    );
  } else {
    todo = myReview ? (
      <p className="text-[0.95rem]">거래가 끝났어요. 리뷰를 남겨 주셔서 고마워요.</p>
    ) : (
      <>
        <p className="mb-4 text-[0.95rem]">거래가 끝났어요. {isClient ? "편집자" : "작가"}에게 리뷰를 남겨 주세요.</p>
        <ReviewForm contractId={id} tags={isClient ? CLIENT_TAGS : EDITOR_TAGS} />
      </>
    );
  }

  return (
    <PageShell width="narrow">
      {done && <Notice>{done}</Notice>}
      {failMsg && <Notice tone="error">{failMsg}</Notice>}
      <Link href={isClient ? "/me/projects" : "/me/applications"} className="text-sm text-zinc-600 hover:text-zinc-950">
        ← {isClient ? "내 프로젝트" : "내 지원 현황"}
      </Link>

      <header className="mt-4">
        <StatusBadge status={badge} />
        <h1 className="mt-3 text-[1.625rem] leading-[1.3] font-medium sm:text-[2rem]">{s.project.title}</h1>
        <p className="mt-2 text-sm text-zinc-600 tabular-nums">
          작가 {s.client.studio_name ?? s.client.name}, 편집자 {s.editor.name}
          <br />
          {won(c.amount)}, 납기 {c.work_days}일, 수정 {c.revision_limit}회
        </p>
        {!cancelled && (
          <ol className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="거래 단계">
            {STEPS.map((label, i) => (
              <li
                key={label}
                aria-current={i === step ? "step" : undefined}
                className={cn(
                  "flex items-center gap-1.5 border-b-2 pb-1",
                  i === step ? "border-brand font-semibold text-brand" : "border-transparent",
                  i < step && "text-zinc-900",
                  i > step && "text-zinc-400",
                )}
              >
                <span className="tabular-nums">{i + 1}</span> {label}
              </li>
            ))}
          </ol>
        )}
      </header>

      <section aria-labelledby="todo-h" className="mt-6 rounded-md border-2 border-zinc-900 bg-white p-5">
        <h2 id="todo-h" className="mb-3 text-sm font-semibold text-zinc-600">
          지금 할 일
        </h2>
        {todo}
      </section>

      {c.originals_url && (
        <section aria-labelledby="org-h" className="mt-8 border-t border-zinc-200 pt-5">
          <h2 id="org-h" className="text-[1.25rem] leading-snug font-semibold">원본 사진</h2>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[0.95rem]">
            <a href={c.originals_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline underline-offset-4">
              원본 링크 열기
            </a>
            {c.originals_shared_at && <span className="text-sm text-zinc-600">{fmtTime(c.originals_shared_at)}에 받음</span>}
          </p>
          {isClient && (projectStatus === "working" || projectStatus === "reviewing") && (
            <div className="mt-3">
              <OriginalsForm contractId={id} current={c.originals_url} />
            </div>
          )}
        </section>
      )}

      {(deliveries?.length ?? 0) > 0 && (
        <section aria-labelledby="dlv-h" className="mt-8">
          <h2 id="dlv-h" className="text-[1.25rem] leading-snug font-semibold">
            납품 기록 <span className="text-sm font-normal text-zinc-600">수정 요청 {used}/{c.revision_limit}회 사용</span>
          </h2>
          <ol className="mt-3 divide-y divide-zinc-200 border-y border-zinc-200">
            {deliveries!.map((d) => (
              <li key={d.id} className="py-4 text-[0.95rem]">
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-semibold">{d.round}차</span>
                  <span className="text-sm text-zinc-600">{fmtTime(d.created_at)}</span>
                  <a href={d.file_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline underline-offset-4">
                    링크 열기
                  </a>
                </p>
                {d.message && <p className="mt-2 whitespace-pre-line text-zinc-800">{d.message}</p>}
                {d.revision_request && (
                  <p className="mt-3 border-l-2 border-zinc-300 pl-3 text-zinc-700">
                    <span className="text-sm text-zinc-500">수정 요청 {fmtTime(d.revision_requested_at!)}</span>
                    <br />
                    {d.revision_request}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {(reviews?.length ?? 0) > 0 && (
        <section aria-labelledby="rev-h" className="mt-8">
          <h2 id="rev-h" className="text-[1.25rem] leading-snug font-semibold">리뷰</h2>
          <ul className="mt-3 divide-y divide-zinc-200 border-y border-zinc-200">
            {[myReview, otherReview].filter(Boolean).map((r) => (
              <li key={r!.reviewer_id} className="py-4 text-[0.95rem]">
                <p className="text-sm text-zinc-600">
                  <span className="font-medium text-zinc-800">{r!.reviewer_id === me.id ? "내가 쓴 리뷰" : `${isClient ? "편집자" : "작가"}가 쓴 리뷰`}</span>
                  <span className="ml-2 text-zinc-900" aria-label={`별점 ${r!.rating}점`}>
                    {"★".repeat(r!.rating)}
                    <span className="text-zinc-300">{"★".repeat(5 - r!.rating)}</span>
                  </span>
                  {r!.tags?.length ? <span className="ml-2">{r!.tags.join(", ")}</span> : null}
                </p>
                <p className="mt-2 whitespace-pre-line">{r!.content}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="ctr-h" className="mt-8 rounded-md border border-zinc-200 bg-white">
        <h2 id="ctr-h" className="border-b border-zinc-200 px-5 py-3 font-bold">
          계약서
        </h2>
        <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-2 px-5 py-4 text-[0.95rem] tabular-nums">
          <dt className="text-zinc-600">작업</dt>
          <dd>
            {s.project.works.map((w) => `${labelOf(WORK_TYPE_OPTIONS, w.work_type)} ${w.quantity}${w.work_type === "reels" ? "편" : "장"}`).join(", ")} ·{" "}
            난이도 {s.project.difficulty === "hard" ? "까다로움" : "보통"}
          </dd>
          <dt className="text-zinc-600">금액</dt>
          <dd>
            {won(c.amount)} <span className="text-zinc-600">(편집자 정산 {won(c.amount - fee)}, 수수료 10% {won(fee)})</span>
          </dd>
          <dt className="text-zinc-600">납기</dt>
          <dd>
            결제일과 원본 링크를 받은 날 중 늦은 날부터 {c.work_days}일
            {dueAt ? ` (${monthDay(dueAt)}까지)` : paid ? " (원본 링크를 받으면 정해져요)" : ""}
          </dd>
          <dt className="text-zinc-600">수정</dt>
          <dd>{c.revision_limit}회까지</dd>
          <dt className="text-zinc-600">포트폴리오</dt>
          <dd>{c.allow_portfolio ? "사용 가능" : "사용 불가"}</dd>
          <dt className="text-zinc-600">작가</dt>
          <dd>
            {s.client.name}
            {s.client.studio_name ? ` (${s.client.studio_name})` : ""} · {labelOf(BUSINESS_TYPE_OPTIONS, s.client.business_type)}
          </dd>
          <dt className="text-zinc-600">편집자</dt>
          <dd>
            {s.editor.name} · {labelOf(BUSINESS_TYPE_OPTIONS, s.editor.business_type)}
          </dd>
        </dl>
        <ol className="list-decimal border-t border-zinc-200 py-4 pr-5 pl-10 text-[0.95rem] leading-relaxed text-zinc-800">
          {s.clauses.map((t, i) => (
            <li key={i} className="py-0.5">
              {t}
            </li>
          ))}
        </ol>
        <div className="grid gap-2 border-t border-zinc-200 px-5 py-4 text-sm sm:grid-cols-2">
          <p>
            작가 서명: <span className={c.client_signed_at ? "font-semibold" : "text-zinc-500"}>{c.client_signed_at ? fmtTime(c.client_signed_at) : "대기"}</span>
          </p>
          <p>
            편집자 서명: <span className={c.editor_signed_at ? "font-semibold" : "text-zinc-500"}>{c.editor_signed_at ? fmtTime(c.editor_signed_at) : "대기"}</span>
          </p>
        </div>
        {c.status === "signed" && (
          <p className="border-t border-zinc-200 px-5 py-3 text-sm text-zinc-600">양측이 서명한 계약서는 고치거나 취소할 수 없어요.</p>
        )}
      </section>

      <p className="mt-6 text-sm">
        <Link href="/me/payments" className="text-zinc-600 underline underline-offset-4 hover:text-zinc-950">
          결제·정산 내역
        </Link>
      </p>
    </PageShell>
  );
}
