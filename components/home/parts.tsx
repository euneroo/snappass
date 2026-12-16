import Link from "next/link";
import { Search } from "lucide-react";
import { OutlineBadge } from "@/components/project-bits";
import { cn } from "@/lib/utils";
import { SHOOT_TYPES, won, type SampleProject, type Viewer } from "./sample";

// 홈(역할별)과 랜딩 페이지가 함께 쓰는 조각들

export const FLOW = [
  { who: "작가", title: "AI 견적 받고 프로젝트 등록", body: "작업과 장수, 난이도를 고르면 AI가 작업별 금액과 근거를 보여줘요. 작업일을 줄이면 할증은 코드가 계산해요." },
  { who: "편집자", title: "지원", body: "공개 예산보다 낮게는 제안할 수 없어요. 수수료 10%를 뺀 예상 수령액을 보고 지원해요." },
  { who: "작가", title: "보정본 비교 후 수락", body: "지원자들이 같은 표준 원본을 보정한 결과를 나란히 놓고 한 명을 골라요." },
  { who: "함께", title: "사진 계약서에 서명", body: "포트폴리오 사용 여부, 저작권과 초상권, 원본 삭제 조항이 처음부터 들어 있어요." },
  { who: "작가", title: "선결제와 원본 전달", body: "결제한 뒤 원본 사진 링크를 보내요. 납기는 링크를 받은 날부터 세요." },
  { who: "편집자", title: "드라이브 링크로 납품", body: "수정 요청은 기본 2회까지예요." },
  { who: "작가", title: "승인과 정산", body: "승인하면 수수료 10%를 뺀 금액이 편집자에게 정산되고, 서로 리뷰를 남겨요." },
];

// 검색창과 촬영 종류 버튼 (SRCH-01)
// 랜딩 규칙 (화면 설계 2-0, Tesla DESIGN.md에서 빌림): 랜딩·로그인 뒤 홈·로그인 화면이 같이 쓴다.
// 버튼은 색만 바뀌고 움직이지 않는다. 모서리 4px, 한 화면에 둘까지
export const inkButton =
  "inline-flex h-10 w-full items-center justify-center rounded-[4px] bg-ink px-6 text-sm font-medium text-white transition-colors duration-300 hover:bg-[#393c41] disabled:opacity-60 sm:w-[13rem]";
export const plainButton =
  "inline-flex h-10 w-full items-center justify-center rounded-[4px] bg-white px-6 text-sm font-medium text-[#393c41] transition-colors duration-300 hover:bg-[#eeeeee] sm:w-[13rem]";
export const sectionTitle = "text-[1.75rem] leading-[1.25] font-medium text-ink sm:text-[2.25rem]";
export const quietLink = "text-sm text-[#5c5e62] underline-offset-4 transition-colors duration-300 hover:text-ink hover:underline";

// 검색창과 촬영 종류 버튼은 넓은 화면에서 한 줄에 둔다. 모서리는 버튼과 같은 4px, 테두리는 로그인 화면과 같은 #D0D1D2 (화면 설계 2-0)
export function SearchBlock({ inputId = "home-search" }: { inputId?: string }) {
  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between xl:gap-8">
      <form action="/projects" role="search" className="flex w-full max-w-xl gap-2">
        <label htmlFor={inputId} className="sr-only">
          제목이나 설명으로 검색
        </label>
        <div className="relative flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#5c5e62]" />
          <input
            id={inputId}
            name="q"
            type="search"
            placeholder="예: 본식 인물보정, 야외 색감"
            className="h-12 w-full rounded-[4px] border border-[#d0d1d2] bg-white pr-3 pl-10 text-base outline-none placeholder:text-[#5c5e62] focus-visible:border-ink focus-visible:ring-3 focus-visible:ring-ink/15"
          />
        </div>
        <button
          type="submit"
          className="h-12 rounded-[4px] border border-[#d0d1d2] bg-white px-5 text-base font-medium text-ink transition-colors duration-300 hover:border-ink"
        >
          검색
        </button>
      </form>
      <ul className="flex flex-wrap gap-2" aria-label="촬영 종류로 보기">
        {SHOOT_TYPES.map((s) => (
          <li key={s.value}>
            <Link
              href={`/projects?shoot=${s.value}`}
              className="inline-flex min-h-11 items-center rounded-[4px] border border-[#d0d1d2] bg-white px-3.5 text-[0.9375rem] text-[#393c41] transition-colors duration-300 hover:border-ink hover:text-ink"
            >
              {s.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// 모집 중인 프로젝트: 똑같은 상자 3개 대신 장부처럼 한 줄에 하나 (화면 설계 1-5, 1-6, 2-0).
// 왼쪽은 무엇을 하는 일인지, 오른쪽은 금액과 마감. 금액이 줄마다 같은 자리에 와서 비교하기 쉽다.
// 이 묶음이 모두 모집 중이라 "모집 중" 배지는 줄마다 달지 않는다
// 휴대폰·태블릿: 제목, 작업 내용, 그 아래 금액(왼쪽)과 마감(오른쪽).
// 넓은 화면(lg): 제목 | 작업 내용 | 금액 | 마감 네 칸을 한 줄에. 가운데가 비지 않게 작업 내용이 가운데 칸으로 간다
export function ProjectCards({ projects, viewer }: { projects: SampleProject[]; viewer: Viewer }) {
  if (projects.length === 0) {
    return (
      <div className="mt-8 border-y border-[#d0d1d2] py-10">
        <p className="font-medium">지금 모집 중인 프로젝트가 없어요.</p>
        {viewer !== "editor" && (
          <Link
            href={viewer === "client" ? "/projects/new" : "/login?next=/projects/new"}
            className="mt-2 inline-block text-[0.9375rem] font-medium text-ink underline underline-offset-4"
          >
            프로젝트 등록하기
          </Link>
        )}
      </div>
    );
  }
  return (
    <ul className="mt-8 border-t border-ink">
      {projects.map((p) => (
        <li key={p.id} className="border-b border-[#d0d1d2]">
          <Link
            href={`/projects/${p.id}`}
            className="group grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-6 gap-y-1 py-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_9.5rem_9rem] lg:items-center lg:gap-x-8"
          >
            <div className="col-span-2 flex min-w-0 flex-col gap-1 lg:col-span-1">
              <span className="text-[0.8125rem] text-[#5c5e62]">{p.shootType}</span>
              <h3 className="text-[1.125rem] leading-snug font-semibold text-ink group-hover:underline group-hover:underline-offset-4">
                {p.title}
              </h3>
            </div>
            <span className="col-span-2 mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.9375rem] text-[#393c41] lg:col-span-1 lg:mb-0">
              {p.works}, 수정 {p.revisions}회
              {(p.difficulty === "까다로움" || p.within3Days) && (
                <span className="flex gap-1.5">
                  {p.difficulty === "까다로움" && <OutlineBadge>{p.difficulty}</OutlineBadge>}
                  {p.within3Days && <OutlineBadge>3일 이내</OutlineBadge>}
                </span>
              )}
            </span>
            <div className="tabular-nums lg:text-right">
              <p className="text-[1.25rem] leading-tight font-semibold text-ink">{won(p.budget)}</p>
              {p.perPhoto && <p className="mt-0.5 text-[0.8125rem] text-[#5c5e62]">{p.perPhoto}</p>}
            </div>
            <p className="pb-0.5 text-right text-[0.875rem] text-[#393c41] tabular-nums">마감 {p.deadline}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// 거래 순서. 실제 순서라 번호를 붙이고, 번호를 먹색으로 또렷하게 둔다. 누가 하는 단계인지는 따로 한 칸
export function FlowList() {
  return (
    <ol className="border-t border-ink">
      {FLOW.map((f, i) => (
        <li
          key={f.title}
          className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 gap-y-1 border-b border-[#e4e4e4] py-6 sm:grid-cols-[2.5rem_4.5rem_minmax(0,1fr)]"
        >
          <span className="text-[1.125rem] leading-snug font-semibold text-ink tabular-nums">{i + 1}</span>
          <span className="hidden pt-1 text-[0.875rem] text-[#5c5e62] sm:block">{f.who}</span>
          <div className="flex max-w-[38rem] flex-col gap-2">
            <span className="text-[1.125rem] leading-snug font-semibold text-ink">
              <span className="font-normal text-[#5c5e62] sm:hidden">{f.who} </span>
              {f.title}
            </span>
            <span className="text-[0.9375rem] leading-[1.75] text-[#393c41] sm:text-base">{f.body}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

// 섹션 머리: 왼쪽 제목, 오른쪽 조용한 링크 (화면 설계 1-6: 제목은 왼쪽 정렬, 설명 줄은 필요할 때만)
export function SectionHead({
  id,
  title,
  link,
  className,
  children,
}: {
  id: string;
  className?: string;
  title: string;
  link?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-2", className)}>
      <div className="flex flex-col gap-3">
        <h2 id={id} className="text-[1.75rem] leading-[1.25] font-medium text-ink sm:text-[2.25rem]">
          {title}
        </h2>
        {children}
      </div>
      {link && (
        <Link href={link.href} className={quietLink}>
          {link.label}
        </Link>
      )}
    </div>
  );
}

export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("border-t border-zinc-200", className)}>
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-8 text-sm text-zinc-600 md:flex-row md:justify-between md:px-8">
        <span>SNAP PASS 스냅패스, 코드잇 풀스택 과제 프로젝트</span>
        <span>
          화면의 편집자 이름, 금액, 사진은 시연용 예시예요.{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-zinc-900">
            개인정보처리방침
          </Link>
        </span>
      </div>
    </footer>
  );
}
