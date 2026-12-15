import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { cn } from "@/lib/utils";
import { Lighttable, type LighttableTile } from "@/components/compare/lighttable";
import { LighttablePreview } from "./lighttable-preview";
import { FlowList, ProjectCards, SearchBlock, SiteFooter } from "./parts";
import type { SampleProject, Viewer } from "./sample";

// 홈 (IA "누구나" 홈). 로그인 전·작가·편집자에 따라 강조 버튼과 프로젝트 묶음이 다르다.
// 프로젝트와 보정 비교는 DB에서 읽어 넘겨받는다 (app/page.tsx). 넘겨받지 못하면(/design 미리보기) 회색 자리를 보여준다.

const HERO_ACTIONS: Record<Viewer, { primary: [string, string]; secondary: [string, string] }> = {
  guest: { primary: ["/login?next=/projects/new", "프로젝트 등록하기"], secondary: ["/editors", "보정 비교 먼저 보기"] },
  client: { primary: ["/projects/new", "프로젝트 등록하기"], secondary: ["/editors", "보정 비교 보기"] },
  editor: { primary: ["/projects", "모집 중인 프로젝트 보기"], secondary: ["/me", "내 보정본 올리기"] },
};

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
                  같은 원본을 편집자마다 보정한 결과예요. 원본은 AI로 만든 가상 인물이고, 얼굴이 나오지 않게 뒷모습으로 만들었어요.{" "}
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
            <SearchBlock />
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
          <ProjectCards projects={projects} viewer={viewer} />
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
            <FlowList />
          </div>
        </section>
      </main>

      <SiteFooter className="bg-[#f7f7f6]" />
    </div>
  );
}
