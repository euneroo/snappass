import Link from "next/link";
import { Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { OutlineBadge, StatusBadge } from "@/components/project-bits";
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

export function SearchBlock({ inputId = "home-search" }: { inputId?: string }) {
  return (
    <div className="flex flex-col gap-3">
      <form action="/projects" role="search" className="flex w-full max-w-2xl gap-2">
        <label htmlFor={inputId} className="sr-only">
          제목이나 설명으로 검색
        </label>
        <div className="relative flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-500" />
          <input
            id={inputId}
            name="q"
            type="search"
            placeholder="예: 본식 인물보정, 야외 색감"
            className="h-12 w-full rounded-md border border-zinc-300 bg-white pr-3 pl-10 text-base outline-none placeholder:text-zinc-500 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/25"
          />
        </div>
        <button type="submit" className={cn(buttonVariants({ variant: "outline" }), "h-12 rounded-md px-5 text-base")}>
          검색
        </button>
      </form>
      <ul className="flex flex-wrap gap-2" aria-label="촬영 종류로 보기">
        {SHOOT_TYPES.map((s) => (
          <li key={s.value}>
            <Link
              href={`/projects?shoot=${s.value}`}
              className="inline-flex min-h-11 items-center rounded-md border border-zinc-300 bg-white px-3.5 text-[0.95rem] text-zinc-800 hover:border-zinc-900"
            >
              {s.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProjectCards({ projects, viewer }: { projects: SampleProject[]; viewer: Viewer }) {
  if (projects.length === 0) {
    return (
      <div className="mt-7 rounded-md border border-dashed border-zinc-300 bg-white px-6 py-10">
        <p className="font-semibold">지금 모집 중인 프로젝트가 없어요</p>
        {viewer !== "editor" && (
          <Link
            href={viewer === "client" ? "/projects/new" : "/login?next=/projects/new"}
            className="mt-3 inline-block font-semibold text-brand underline underline-offset-4"
          >
            프로젝트 등록하기
          </Link>
        )}
      </div>
    );
  }
  return (
    <ul className="mt-7 grid gap-4 md:grid-cols-3">
      {projects.map((p) => (
        <li key={p.id}>
          <Link
            href={`/projects/${p.id}`}
            className="group flex h-full flex-col gap-4 rounded-md border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-900"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status="recruiting" />
              {p.difficulty === "까다로움" && <OutlineBadge>{p.difficulty}</OutlineBadge>}
              {p.within3Days && <OutlineBadge>3일 이내</OutlineBadge>}
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm text-zinc-600">{p.shootType}</span>
              <h3 className="text-[1.1rem] leading-snug font-bold tracking-[-0.02em] group-hover:underline group-hover:underline-offset-4">
                {p.title}
              </h3>
              <span className="text-sm text-zinc-700">
                {p.works}, 수정 {p.revisions}회
              </span>
            </div>
            <div className="mt-auto flex items-end justify-between gap-3 border-t border-zinc-100 pt-4">
              <div className="tabular-nums">
                <p className="text-xl font-bold tracking-[-0.02em]">{won(p.budget)}</p>
                <p className="text-sm text-zinc-600">{p.perPhoto ?? ""}</p>
              </div>
              <p className="text-sm text-zinc-600">마감 {p.deadline}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// 거래 순서. 실제 순서라 번호를 붙인다
export function FlowList() {
  return (
    <ol className="border-t border-zinc-900">
      {FLOW.map((f, i) => (
        <li
          key={f.title}
          className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-4 gap-y-1 border-b border-zinc-200 py-4 sm:grid-cols-[2.25rem_4rem_minmax(0,1fr)]"
        >
          <span className="pt-0.5 text-sm font-semibold text-zinc-500 tabular-nums">{i + 1}</span>
          <span className="hidden pt-0.5 text-sm text-zinc-600 sm:block">{f.who}</span>
          <div className="flex flex-col gap-1">
            <span className="font-semibold">
              <span className="text-zinc-600 sm:hidden">{f.who}: </span>
              {f.title}
            </span>
            <span className="text-[0.95rem] leading-relaxed text-zinc-700">{f.body}</span>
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
      <div className="flex flex-col gap-2">
        <h2 id={id} className="text-[1.5rem] leading-[1.25] font-medium text-ink sm:text-[1.9rem]">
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
