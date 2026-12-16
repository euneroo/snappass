import Image from "next/image";
import Link from "next/link";
import { DetailFix, type DetailPoint } from "@/components/compare/detail-fix";
import { SiteHeader } from "@/components/site-header";
import { FlowList, inkButton, plainButton, ProjectCards, SearchBlock, SectionHead, SiteFooter } from "./parts";
import type { SampleProject } from "./sample";

// 랜딩 페이지 (AUTH-09, PRD 결정 기록 2026-12-14). 로그인 전 첫 화면(/)에만 보인다.
// 로그인하면 같은 주소에서 역할별 홈(home-view.tsx)을 본다.
// 방향 (화면 설계 2-0, 2026-12-14): Tesla DESIGN.md의 규칙을 빌려 온다.
// 화면 하나에 메시지 하나, 사진이 주인공, 그림자·테두리·그라데이션 없음, 제목은 굵기 500, 버튼은 둘까지·모서리 4px.
// 2026-12-16: 카드 3칸과 마지막 시작 칸을 빼고, 섹션 제목을 왼쪽 정렬로 (화면 설계 1-6, 2-0). 차별화 2·3은 거래 순서 안에.
// 2026-12-16: 서비스 뜻을 "손 많이 가는 디테일 보정을 맡긴다"로 (PRD v0.16). 보정 비교 칸은 원본 ↔ 보정본 + 고친 곳 표시 (CMP-07).

const primary = inkButton;
// 흰 버튼은 첫 화면의 흰 빛 위에서 묻히지 않게 옅은 테두리 (12/17 사용자 결정)
const secondary = `${plainButton} border border-[#d0d1d2]`;

// 고친 곳 (사진 안 위치 %). 사진은 scripts/make-landing-detail.mjs로 만든다
// 신부 전신 뒷모습 (얼굴 없음): 웨딩 보정에서 손이 많이 가는 드레스와 배경 정리 (2026-12-16)
const DETAIL_POINTS: DetailPoint[] = [
  { label: "비상구 표시", before: "벽에 걸린 초록 비상구 표시", after: "지움", x: 27.5, y: 10.5 },
  { label: "치마 주름", before: "구겨진 새틴 주름", after: "매끈하게 폄", x: 62, y: 66 },
  { label: "바닥 전선", before: "바닥에 늘어진 전선", after: "지움", x: 88, y: 63 },
  { label: "드레스 얼룩", before: "끌린 자락의 얼룩", after: "깨끗한 흰 자락", x: 19.5, y: 90 },
];

export function LandingView({ projects }: { projects: SampleProject[] }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-white text-ink">
      {/* 헤더는 사진과 떼어 흰 바탕으로 둔다 (12/16 사용자 요청: 사진이 메뉴 줄까지 올라오면 어색함) */}
      <SiteHeader viewer="guest" />
      <main className="flex-1">
        {/* 첫 화면: 헤더 아래 남은 화면 높이 전체를 사진으로. 4.3125rem = 헤더 높이 68px + 아래 줄 1px */}
        <section className="relative isolate h-[calc(100svh-4.3125rem)] min-h-[32rem] overflow-hidden">
          <Image
            src="/brand/hand-off.jpg"
            alt="한 사람이 다른 사람에게 메모리카드를 건네는 손"
            fill
            preload
            fetchPriority="high"
            // 화면 높이를 꽉 채우는 가로 사진(약 2:1)이라 세로 화면에서는 폭이 화면 높이의 약 2배로 그려진다.
            // 100vw로 두면 휴대폰이 작은 파일을 받아 크게 늘려 흐려진다
            sizes="(orientation: portrait) 200vh, 100vw"
            quality={90}
            className="-z-10 object-cover object-[52%_50%] sm:object-[60%_50%]"
          />
          {/* 글 뒤에 흰 빛 (12/17 사용자 선택): 사진 위에 글이 떠 보이지 않게, 창문 빛이 글 쪽으로 퍼진 것처럼.
              세로는 글 묶음 바로 아래에서 끝나 손은 건드리지 않는다. 휴대폰은 섹션 전체 기준 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_80%_27%_at_50%_27%,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.7)_55%,rgba(255,255,255,0)_100%)] sm:bg-none"
          >
            {/* PC: 흰 빛을 화면이 아니라 "사진" 기준으로 둔다. 화면 비율마다 사진이 잘리는 위치가 달라
                화면 %로 두면 벽 모서리를 넘어 튀어나온다 (12/17 사용자 지적).
                아래 상자는 위 Image(object-cover, 가로 60% 기준, 사진 2720×1380 = 1.971:1)가 그려지는 자리와 똑같다.
                사진 기준 위치: 왼쪽 창틀 기둥 약 25~33%, 오른쪽 벽 모서리 약 81.4% */}
            <div className="absolute inset-0 hidden overflow-hidden [container-type:size] sm:block">
              <div className="absolute top-[calc((100cqh-max(100cqh,50.74cqw))*0.5)] left-[calc((100cqw-max(100cqw,197.1cqh))*0.6)] h-[max(100cqh,50.74cqw)] w-[max(100cqw,197.1cqh)]">
                {/* 창틀 기둥(25%부터)에 걸쳐 서서히 밝아지고, 벽 모서리(81.4%)보다 앞(80.5%)에서 다 사라진다 */}
                <div className="absolute inset-y-0 right-[19.5%] left-[24.9%] bg-[radial-gradient(ellipse_80%_20%_at_45%_30%,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.7)_55%,rgba(255,255,255,0)_100%)] [mask-image:linear-gradient(to_right,transparent,black_13%,black_86%,transparent)]" />
              </div>
            </div>
          </div>
          {/* 글과 버튼을 사진 위쪽 빈 벽에 모은다. 아래쪽 손(메모리카드)을 가리지 않게 (12/16 사용자 요청) */}
          <div className="mx-auto flex h-full max-w-6xl flex-col items-center px-5 pt-[5svh] text-center sm:pt-[12svh] md:px-8 lg:pt-[14svh]">
            <div className="flex flex-col items-center gap-4 sm:gap-5">
              <h1 className="text-[2rem] leading-[1.2] font-medium tracking-[-0.01em] text-ink sm:text-[2.75rem] lg:text-[3rem]">
                보정은 맡기고,<br className="sm:hidden" /> 촬영에 집중하세요
              </h1>
              <p className="max-w-xl text-[0.9375rem] leading-[1.7] text-[#393c41] sm:text-base">
                웨딩 작가와 보정 편집자를 잇는 웨딩 보정 외주 플랫폼
                <br />
                손 많이 가는 디테일 보정을 계약서와 선결제로 안심하고 맡기세요
              </p>
            </div>
            <div className="mt-6 flex w-full max-w-[22rem] gap-2 sm:mt-8 sm:w-auto sm:max-w-none sm:gap-5 [&>a]:flex-1 [&>a]:px-3 [&>a]:whitespace-nowrap sm:[&>a]:flex-none sm:[&>a]:px-6">
              {/* 첫 화면은 작가에게 말한다. 가입 뒤 역할을 고르면 바로 프로젝트 등록(AI 견적)으로 (12/16 사용자 결정) */}
              <Link href="/login?mode=signup&next=/projects/new" className={primary}>
                보정 맡기기
              </Link>
              <Link href="/editors" className={secondary}>
                보정 비교 보기
              </Link>
            </div>
            {/* 편집자 입구는 버튼보다 한 단계 낮게, 글자 링크로 (12/16 사용자 결정) */}
            <p className="mt-5 text-[0.8125rem] text-[#5c5e62] sm:text-[0.875rem]">
              보정 편집자로 일하고 싶다면
              <Link href="/login?mode=signup&next=/projects" className="ml-2.5 font-medium text-ink underline underline-offset-4 hover:no-underline">
                편집자로 가입하기
              </Link>
            </p>
          </div>
        </section>

        {/* 디테일 보정 예시 (차별화 1, CMP-07): 톤은 작가·AI가, 손 많이 가는 디테일은 편집자가 */}
        <section aria-labelledby="compare-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20 lg:py-28">
            <SectionHead id="compare-heading" title="톤은 AI가, 디테일은 편집자가" link={{ href: "/editors", label: "편집자별 보정 비교" }} />
            <div className="mt-10 lg:mt-14">
              <DetailFix
                original="/samples/detail-dress-original.jpg"
                edited="/samples/detail-dress-edited.jpg"
                points={DETAIL_POINTS}
                caption="사진은 AI로 만든 가상 인물이에요. 보정본은 시연용 예시예요."
              />
            </div>
          </div>
        </section>

        {/* 거래 순서 (차별화 2·3은 1단계 AI 견적, 4단계 사진 계약서) */}
        <section aria-labelledby="flow-heading">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:px-8 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16 lg:py-28">
            <SectionHead id="flow-heading" title="거래 순서" className="self-start lg:sticky lg:top-10">
              <p className="max-w-[22rem] text-[0.9375rem] leading-[1.75] text-[#393c41] sm:text-base">결제한 돈은 작가가 결과물을 승인할 때까지 플랫폼이 보관해요.</p>
            </SectionHead>
            <FlowList />
          </div>
        </section>

        {/* 모집 중인 프로젝트와 검색 (SRCH-01) */}
        <section aria-labelledby="projects-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20 lg:py-28">
            <SectionHead id="projects-heading" title="모집 중인 프로젝트" link={{ href: "/projects", label: "전체 보기" }} />
            <div className="mt-10 lg:mt-14">
              <SearchBlock />
            </div>
            <ProjectCards projects={projects} viewer="guest" />
          </div>
        </section>
      </main>

      <SiteFooter className="border-[#eeeeee] bg-white" />
    </div>
  );
}
