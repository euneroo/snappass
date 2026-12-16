import Link from "next/link";
import { cn } from "@/lib/utils";
import { deadlineLabel, daysLeft } from "@/lib/dates";
import { labelOf, SHOOT_TYPE_OPTIONS, STATUS_LABEL, WORK_TYPE_OPTIONS, type ShownStatus } from "@/lib/labels";
import { perUnit, won, type WorkInput } from "@/lib/money";

// 상태 배지 (화면 설계 1-3, 2026-12-16): 색 칠한 알약 대신 색 점 + 글자. 색만으로 뜻을 전하지 않는다
const STATUS_DOT: Record<ShownStatus, string> = {
  upcoming: "bg-status-open-foreground",
  recruiting: "bg-status-open-foreground",
  contracting: "bg-status-progress-foreground",
  working: "bg-status-progress-foreground",
  reviewing: "bg-status-progress-foreground",
  completed: "bg-status-done-foreground",
  closed: "bg-status-closed-foreground",
  cancelled: "bg-status-closed-foreground",
};

export function StatusBadge({ status }: { status: ShownStatus }) {
  const off = status === "closed" || status === "cancelled";
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[0.8rem] font-medium", off ? "text-zinc-500" : "text-zinc-800")}>
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT[status])} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function OutlineBadge({ children }: { children: React.ReactNode }) {
  return <span className="rounded border border-zinc-300 px-2 py-[3px] text-xs font-medium text-zinc-700">{children}</span>;
}

// "인물보정 120장 외 1"
export function worksSummary(works: WorkInput[], full = false) {
  if (!works.length) return "";
  const one = (w: WorkInput) => `${labelOf(WORK_TYPE_OPTIONS, w.work_type)} ${w.quantity.toLocaleString("ko-KR")}${w.work_type === "reels" ? "편" : "장"}`;
  if (full) return works.map(one).join(", ");
  return works.length > 1 ? `${one(works[0])} 외 ${works.length - 1}` : one(works[0]);
}

export function perUnitLabel(budget: number, works: WorkInput[]) {
  const u = perUnit(budget, works);
  return u ? `${u.unit}당 약 ${won(u.amount)}` : null;
}

export type ProjectLike = {
  id: string;
  title: string;
  shoot_type: string;
  difficulty: string;
  budget: number;
  work_days: number;
  revision_limit: number;
  recruit_end_at: string;
  works: WorkInput[];
};

// 목록 한 줄 (화면 설계 3장). 카드 격자 대신 줄로 쌓아 금액과 마감을 위아래로 비교한다.
// 목록은 상자 없이 위 먹색 줄 + 줄 사이 옅은 선 (화면 설계 1-5, 2026-12-16 v0.9). 그래서 줄에 좌우 여백이 없다
export function ProjectListRow({ p, status }: { p: ProjectLike; status: ShownStatus }) {
  const muted = status !== "recruiting" && status !== "upcoming";
  const unit = perUnitLabel(p.budget, p.works);
  const soon = !muted && daysLeft(p.recruit_end_at) <= 3;
  return (
    <li>
      <Link
        href={`/projects/${p.id}`}
        className="group grid gap-x-6 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto]"
      >
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={status} />
            {p.difficulty === "hard" && <OutlineBadge>까다로움</OutlineBadge>}
            {p.work_days <= 3 && <OutlineBadge>3일 이내</OutlineBadge>}
          </div>
          <h3 className={cn("truncate text-base font-semibold group-hover:underline group-hover:underline-offset-4", muted && "text-zinc-600")}>
            {p.title}
          </h3>
          <p className="text-sm text-zinc-600">
            {labelOf(SHOOT_TYPE_OPTIONS, p.shoot_type)}, {worksSummary(p.works)}, 수정 {p.revision_limit}회
          </p>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 tabular-nums sm:flex-col sm:items-end sm:gap-1 sm:text-right">
          <p className="text-[1.25rem] leading-tight font-semibold text-ink">{won(p.budget)}</p>
          {unit && <p className="text-sm text-zinc-600">{unit}</p>}
          <p className={cn("text-sm", soon ? "font-semibold text-zinc-900" : "text-zinc-600")}>{deadlineLabel(p.recruit_end_at)}</p>
        </div>
      </Link>
    </li>
  );
}
