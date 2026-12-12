import Link from "next/link";
import { Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { cn } from "@/lib/utils";
import { Lighttable, type LighttableTile } from "@/components/compare/lighttable";
import { LighttablePreview } from "./lighttable-preview";
import { SHOOT_TYPES, won, type SampleProject, type Viewer } from "./sample";

// 홈 (IA "누구나" 홈). 로그인 전·작가·편집자에 따라 강조 버튼과 프로젝트 묶음이 다르다.
// 프로젝트와 보정 비교는 DB에서 읽어 넘겨받는다 (app/page.tsx). 넘겨받지 못하면(/design 미리보기) 회색 자리를 보여준다.

const HERO_ACTIONS: Record<Viewer, { primary: [string, string]; secondary: [string, string] }> = {
  guest: { primary: ["/login?next=/projects/new", "프로젝트 등록하기"], secondary: ["/editors", "보정 비교 먼저 보기"] },
  client: { primary: ["/projects/new", "프로젝트 등록하기"], secondary: ["/editors", "보정 비교 보기"] },
  editor: { primary: ["/projects", "모집 중인 프로젝트 보기"], secondary: ["/me", "내 보정본 올리기"] },
};

const FLOW = [
  { who: "작가", title: "프로젝트 등록", body: "작업과 수량, 난이도를 고르면 AI가 작업별 견적과 근거를 보여줘요. 작업일을 짧게 잡으면 할증 금액도 함께 계산돼요." },
  { who: "편집자", title: "지원", body: "공개 예산보다 낮게는 제안할 수 없어요. 지원하기 전에 수수료를 뺀 예상 수령액을 먼저 보여줘요." },
  { who: "작가", title: "보정본 비교 후 수락", body: "지원자들이 같은 원본을 보정한 결과를 나란히 보고 한 명을 골라요." },
  { who: "함께", title: "계약서 서명", body: "포트폴리오 사용 여부와 저작권·초상권 조항이 들어간 계약서에 둘 다 서명해요." },
  { who: "작가", title: "선결제", body: "작업을 시작하기 전에 플랫폼에 결제해요. 결제 화면에서 예상 원천징수 안내를 함께 확인해요." },
  { who: "편집자", title: "드라이브 링크로 납품", body: "원본과 결과물은 드라이브 링크로 주고받아요. 수정 요청은 기본 2회까지예요." },
  { who: "작가", title: "승인과 정산", body: "승인하면 수수료 10%를 뺀 금액이 편집자에게 정산되고, 서로 리뷰를 남겨요." },
];

export function HomeView({
  viewer,
  unread = 0,
  projects,
  needsProfile = false,
  compare,
}: {
  viewer: Viewer;
  unread?: number;
  projects: SampleProject[];
  needsProfile?: boolean;
  compare?: { original: { url: string; title: string }; tiles: LighttableTile[]; focus: { x: number; y: number; scale: number } };
}) {
  const actions = HERO_ACTIONS[viewer];
  const isEditor = viewer === "editor";

  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#f7f7f6] text-zinc-950">
      <SiteHeader viewer={viewer} unread={unread} />

      <main className="flex-1">
        {/* 첫 화면 */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-12 pb-14 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:pt-20 lg:pb-20">
          <div className="flex flex-col gap-6">
            <p className="text-sm font-semibold text-brand">웨딩 작가와 인물보정 편집자를 잇는 외주</p>
            <h1 className="text-[2.1rem] leading-[1.22] font-bold tracking-[-0.035em] sm:text-[2.75rem]">
              같은 원본, 다른 보정.
              <br />
              맡기기 전에 보고 고르세요.
            </h1>
            <p className="max-w-[34rem] text-[1.05rem] leading-[1.75] text-zinc-700">
              편집자들이 같은 표준 원본을 각자 보정해 두었어요. 내 스타일에 맞는 사람을 고르고,
              계약서와 선결제로 서로 안심하고 거래하세요.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={actions.primary[0]}
                className={cn(buttonVariants(), "h-12 rounded-md px-6 text-base font-semibold")}
              >
                {actions.primary[1]}
              </Link>
              <Link
                href={actions.secondary[0]}
                className="inline-flex min-h-12 items-center px-2 text-base font-semibold text-zinc-900 underline decoration-zinc-400 underline-offset-[6px] hover:decoration-zinc-900"
              >
                {actions.secondary[1]}
              </Link>
            </div>
          </div>

          {compare && compare.tiles.length > 0 ? (
            <Lighttable
              dense
              original={compare.original}
              tiles={compare.tiles.slice(0, 3)}
              focus={compare.focus}
              tabs={<span className="font-semibold">본식 스냅 표준 원본</span>}
              caption={
                <>
                  같은 원본을 편집자마다 보정한 결과예요. 원본은 AI로 만든 가상 인물이에요.{" "}
                  <Link href="/editors" className="underline underline-offset-4">
                    촬영 종류별로 더 보기
                  </Link>
                </>
              }
            />
          ) : (
            <LighttablePreview />
          )}
        </section>

        {/* 프로젝트 찾기 */}
        <section aria-labelledby="find-heading" className="border-y border-zinc-200 bg-white">
          <div className="mx-auto grid max-w-6xl gap-4 px-5 py-8 md:px-8 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-10">
            <h2 id="find-heading" className="text-lg font-bold tracking-[-0.02em] lg:pt-2.5">
              프로젝트 찾기
            </h2>
            <div className="flex flex-col gap-3">
              <form action="/projects" role="search" className="flex w-full max-w-2xl gap-2">
                <label htmlFor="home-search" className="sr-only">
                  제목이나 설명으로 검색
                </label>
                <div className="relative flex-1">
                  <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="home-search"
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
                      className="inline-flex min-h-11 items-center rounded-md border border-zinc-300 px-3.5 text-[0.95rem] text-zinc-800 hover:border-zinc-900"
                    >
                      {s.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 프로젝트 묶음 */}
        <section aria-labelledby="projects-heading" className="mx-auto max-w-6xl px-5 py-14 md:px-8 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <h2 id="projects-heading" className="text-2xl font-bold tracking-[-0.03em]">
                {isEditor ? "내 작업에 맞는 프로젝트" : "지금 모집 중인 프로젝트"}
              </h2>
              <p className="text-[0.95rem] text-zinc-600">
                {isEditor
                  ? "프로필의 주 촬영 종류와 할 수 있는 작업을 기준으로 골랐어요."
                  : "마감이 가까운 순서예요. 금액은 공개 예산이에요."}
              </p>
            </div>
            <Link href="/projects" className="text-[0.95rem] font-semibold text-brand underline underline-offset-4">
              전체 보기
            </Link>
          </div>

          {needsProfile && (
            <p className="mt-6 text-[0.95rem] text-zinc-700">
              주 촬영 종류와 작업을 입력하면 맞는 프로젝트를 골라 드려요.{" "}
              <Link href="/me" className="font-semibold text-brand underline underline-offset-4">내 프로필</Link>
            </p>
          )}
          {projects.length === 0 && (
            <div className="mt-7 rounded-md border border-dashed border-zinc-300 bg-white px-6 py-10">
              <p className="font-semibold">지금 모집 중인 프로젝트가 없어요</p>
              {viewer !== "editor" && (
                <Link href={viewer === "client" ? "/projects/new" : "/login?next=/projects/new"} className="mt-3 inline-block font-semibold text-brand underline underline-offset-4">
                  프로젝트 등록하기
                </Link>
              )}
            </div>
          )}
          <ul className="mt-7 grid gap-4 md:grid-cols-3">
            {projects.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/projects/${p.id}`}
                  className="group flex h-full flex-col gap-4 rounded-md border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-900"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                    <span className="rounded bg-status-open px-2 py-1 text-status-open-foreground">모집 중</span>
                    {p.difficulty === "까다로움" && (
                      <span className="rounded border border-zinc-300 px-2 py-[3px] text-zinc-700">{p.difficulty}</span>
                    )}
                    {p.within3Days && (
                      <span className="rounded border border-zinc-300 px-2 py-[3px] text-zinc-700">3일 이내</span>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-sm text-zinc-600">{p.shootType}</span>
                    <h3 className="text-[1.1rem] leading-snug font-bold tracking-[-0.02em] group-hover:underline group-hover:underline-offset-4">
                      {p.title}
                    </h3>
                    <span className="text-sm text-zinc-700">
                      {p.works} · 수정 {p.revisions}회
                    </span>
                  </div>
                  <div className="mt-auto flex items-end justify-between gap-3 border-t border-zinc-100 pt-4">
                    <div className="tabular-nums">
                      <p className="text-xl font-bold tracking-[-0.02em]">{won(p.budget)}</p>
                      <p className="text-sm text-zinc-600">
                        {p.perPhoto ?? ""}
                      </p>
                    </div>
                    <p className="text-sm text-zinc-600">마감 {p.deadline}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* 거래 흐름 */}
        <section aria-labelledby="flow-heading" className="border-t border-zinc-200 bg-white">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14 lg:py-16">
            <div className="flex flex-col gap-3">
              <h2 id="flow-heading" className="text-2xl font-bold tracking-[-0.03em]">
                거래는 이렇게 흘러가요
              </h2>
              <p className="text-[0.95rem] leading-relaxed text-zinc-600">
                돈은 작업 전에 플랫폼에 맡기고, 작가가 승인해야 편집자에게 정산돼요. 계약서에는 사진에
                필요한 조항이 처음부터 들어 있어요.
              </p>
            </div>
            <ol className="border-t border-zinc-900">
              {FLOW.map((f, i) => (
                <li
                  key={f.title}
                  className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-4 gap-y-1 border-b border-zinc-200 py-4 sm:grid-cols-[2.25rem_4rem_minmax(0,1fr)]"
                >
                  <span className="pt-0.5 text-sm font-semibold text-zinc-500 tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="hidden pt-0.5 text-sm text-zinc-600 sm:block">{f.who}</span>
                  <div className="flex flex-col gap-1">
                    <span className="font-semibold">
                      <span className="text-zinc-600 sm:hidden">{f.who} · </span>
                      {f.title}
                    </span>
                    <span className="text-[0.95rem] leading-relaxed text-zinc-700">{f.body}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-[#f7f7f6]">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-8 text-sm text-zinc-600 md:flex-row md:justify-between md:px-8">
          <span>SNAP PASS 스냅패스 · 코드잇 풀스택 과제 프로젝트</span>
          <span>
            화면의 편집자 이름, 금액, 사진 자리는 시연용 예시예요.{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-zinc-900">
              개인정보처리방침
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
