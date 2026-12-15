import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { Lighttable, type LighttableTile } from "@/components/compare/lighttable";
import { LighttablePreview } from "./lighttable-preview";
import { FlowList, inkButton, plainButton, ProjectCards, quietLink, SearchBlock, sectionTitle, SiteFooter } from "./parts";
import type { SampleProject, Viewer } from "./sample";

// 로그인 뒤 홈 (IA "누구나" 홈). 작가·편집자에 따라 버튼과 프로젝트 묶음이 다르다.
// 모양은 랜딩과 같은 규칙(화면 설계 2-0, 2-1): 흰 바탕과 #F4F4F4 띠, 굵기 500 제목, 먹색 버튼, 경계선 없음.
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
    <div className="flex min-h-full flex-1 flex-col bg-white text-ink">
      <SiteHeader viewer={viewer} unread={unread} />

      <main className="flex-1">
        {/* 첫 화면: 메시지 하나와 보정 비교. 랜딩과 같은 규칙(굵기 500 제목, 먹색, 버튼 둘) */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-12 pb-16 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:pt-20 lg:pb-24">
          <div className="flex flex-col gap-4">
            <h1 className="text-[1.75rem] leading-[1.25] font-medium sm:text-[2.5rem]">
              같은 원본, 다른 보정.
              <br />
              맡기기 전에 보고 고르세요
            </h1>
            <p className="max-w-[32rem] text-[0.95rem] leading-relaxed text-[#393c41]">
              {isEditor
                ? "표준 원본을 보정해 올려 두면, 작가가 지원자를 고를 때 내 보정본을 다른 편집자와 나란히 봐요."
                : "편집자들이 같은 표준 원본을 각자 보정해 두었어요. 내 스타일에 맞는 사람을 고르고, 계약서와 선결제로 안심하고 맡기세요."}
            </p>
            <div className="flex w-full max-w-[20rem] flex-col gap-3 pt-3 sm:w-auto sm:max-w-none sm:flex-row sm:gap-4">
              <Link href={actions.primary[0]} className={inkButton}>
                {actions.primary[1]}
              </Link>
              <Link href={actions.secondary[0]} className={`${plainButton} border border-[#d0d1d2]`}>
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

        {/* 프로젝트 찾기와 묶음 (SRCH-01) */}
        <section aria-labelledby="projects-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 lg:py-24">
            <div className="flex flex-col items-center gap-3 text-center">
              <h2 id="projects-heading" className={sectionTitle}>
                {isEditor ? "내 작업에 맞는 프로젝트" : "지금 모집 중인 프로젝트"}
              </h2>
              <p className="text-[0.95rem] text-[#393c41]">
                {isEditor
                  ? "프로필의 주 촬영 종류와 할 수 있는 작업을 기준으로 골랐어요."
                  : "마감이 가까운 순서예요. 금액은 공개 예산이에요."}
              </p>
            </div>
            <div className="mt-10 flex justify-center">
              <SearchBlock />
            </div>
            {needsProfile && (
              <p className="mt-6 text-center text-[0.95rem] text-[#393c41]">
                주 촬영 종류와 작업을 입력하면 맞는 프로젝트를 골라 드려요.{" "}
                <Link href="/me" className="font-medium text-ink underline underline-offset-4">
                  내 프로필
                </Link>
              </p>
            )}
            <ProjectCards projects={projects} viewer={viewer} />
            <p className="mt-8 text-center">
              <Link href="/projects" className={quietLink}>
                프로젝트 전체 보기
              </Link>
            </p>
          </div>
        </section>

        {/* 거래 순서 */}
        <section aria-labelledby="flow-heading">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14 lg:py-24">
            <div className="flex flex-col gap-3">
              <h2 id="flow-heading" className={sectionTitle}>
                거래는 이렇게 흘러가요
              </h2>
              <p className="text-[0.95rem] leading-relaxed text-[#393c41]">
                돈은 작업 전에 플랫폼에 맡기고, 작가가 승인해야 편집자에게 정산돼요. 계약서에는 사진에 필요한 조항이 처음부터 들어 있어요.
              </p>
            </div>
            <FlowList />
          </div>
        </section>
      </main>

      <SiteFooter className="border-[#eeeeee] bg-white" />
    </div>
  );
}
