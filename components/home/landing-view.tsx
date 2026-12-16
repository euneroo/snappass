import Image from "next/image";
import Link from "next/link";
import { Lighttable, type LighttableTile } from "@/components/compare/lighttable";
import { SiteHeader } from "@/components/site-header";
import { FlowList, inkButton, plainButton, ProjectCards, SearchBlock, SectionHead, SiteFooter } from "./parts";
import type { SampleProject } from "./sample";

// 랜딩 페이지 (AUTH-09, PRD 결정 기록 2026-12-14). 로그인 전 첫 화면(/)에만 보인다.
// 로그인하면 같은 주소에서 역할별 홈(home-view.tsx)을 본다.
// 방향 (화면 설계 2-0, 2026-12-14): Tesla DESIGN.md의 규칙을 빌려 온다.
// 화면 하나에 메시지 하나, 사진이 주인공, 그림자·테두리·그라데이션 없음, 제목은 굵기 500, 버튼은 둘까지·모서리 4px.
// 2026-12-16: 카드 3칸과 마지막 시작 칸을 빼고, 섹션 제목을 왼쪽 정렬로 (화면 설계 1-6, 2-0). 차별화 2·3은 거래 순서 안에.

const primary = inkButton;
const secondary = plainButton;

export function LandingView({
  projects,
  compare,
}: {
  projects: SampleProject[];
  compare?: { original: { url: string; title: string }; tiles: LighttableTile[]; focus: { x: number; y: number; scale: number } };
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-white text-ink">
      <main className="flex-1">
        {/* 첫 화면: 화면 높이 전체를 사진으로. 헤더는 사진 위에 떠 있다 */}
        <section className="relative isolate h-[100svh] min-h-[36rem] overflow-hidden">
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
          <SiteHeader viewer="guest" overlay />
          <div className="mx-auto flex h-full max-w-6xl flex-col items-center justify-between px-5 pt-[22svh] pb-[7svh] text-center md:px-8 lg:pt-[18svh]">
            <div className="flex flex-col items-center gap-3">
              <h1 className="text-[1.75rem] leading-[1.25] font-medium text-ink sm:text-[2.5rem]">
                보정은 맡기고,<br className="sm:hidden" /> 촬영에 집중하세요
              </h1>
              <p className="max-w-xl text-[0.95rem] leading-relaxed text-[#393c41]">
                웨딩 작가와 보정 편집자를 잇는 웨딩 보정 외주 플랫폼
                <br />
                스타일에 맞는 편집자를 고르고, 계약서와 선결제로 안심하고 거래하세요
              </p>
            </div>
            <div className="flex w-full max-w-[20rem] flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row sm:gap-5">
              <Link href="/login" className={primary}>
                가입하고 시작하기
              </Link>
              <Link href="/editors" className={secondary}>
                보정 비교 보기
              </Link>
            </div>
          </div>
        </section>

        {/* 표준 원본 보정 비교 (차별화 1): 설명 대신 실제 데이터로 */}
        <section aria-labelledby="compare-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 lg:py-28">
            <SectionHead id="compare-heading" title="표준 원본 보정 비교" link={{ href: "/editors", label: "촬영 종류별로 더 보기" }} />
            {compare && compare.tiles.length > 0 && (
              <div className="mt-10">
                <Lighttable
                  original={compare.original}
                  tiles={compare.tiles.slice(0, 3)}
                  focus={compare.focus}
                  tabs={<span className="font-semibold">본식 스냅</span>}
                  caption="원본은 AI로 만든 가상 인물이고, 얼굴이 나오지 않게 뒷모습으로 만들었어요. 보정본은 시연용 예시예요."
                />
              </div>
            )}
          </div>
        </section>

        {/* 거래 순서 (차별화 2·3은 1단계 AI 견적, 4단계 사진 계약서) */}
        <section aria-labelledby="flow-heading">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16 lg:py-28">
            <SectionHead id="flow-heading" title="거래 순서" className="self-start lg:sticky lg:top-10">
              <p className="max-w-[22rem] text-[0.9375rem] leading-[1.7] text-[#393c41]">결제한 돈은 작가가 결과물을 승인할 때까지 플랫폼이 보관해요.</p>
            </SectionHead>
            <FlowList />
          </div>
        </section>

        {/* 모집 중인 프로젝트와 검색 (SRCH-01) */}
        <section aria-labelledby="projects-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 lg:py-28">
            <SectionHead id="projects-heading" title="모집 중인 프로젝트" link={{ href: "/projects", label: "전체 보기" }} />
            <div className="mt-10">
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
