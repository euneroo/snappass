import Image from "next/image";
import Link from "next/link";
import { Lighttable, type LighttableTile } from "@/components/compare/lighttable";
import { SiteHeader } from "@/components/site-header";
import { FlowList, ProjectCards, SearchBlock, SiteFooter } from "./parts";
import type { SampleProject } from "./sample";

// 랜딩 페이지 (AUTH-09, PRD 결정 기록 2026-12-14). 로그인 전 첫 화면(/)에만 보인다.
// 로그인하면 같은 주소에서 역할별 홈(home-view.tsx)을 본다.
// 방향 (화면 설계 2-0, 2026-12-14): Tesla DESIGN.md의 규칙을 빌려 온다.
// 화면 하나에 메시지 하나, 사진이 주인공, 그림자·테두리·그라데이션 없음, 제목은 굵기 500, 버튼은 둘까지·모서리 4px.

const WORRIES = [
  {
    photo: "/samples/studio-preview.jpg",
    q: "내 스타일대로 나올까?",
    a: "편집자들이 같은 원본을 보정한 결과를 나란히 보고 골라요. 지원자끼리도 같은 사진으로 비교해요.",
  },
  {
    photo: "/samples/outdoor-preview.jpg",
    q: "얼마를 줘야 할까?",
    a: "작업과 장수, 난이도를 고르면 AI가 작업별 금액과 근거를 보여줘요. 급한 일은 할증 금액도 함께 계산해요.",
  },
  {
    photo: "/samples/ceremony-preview.jpg",
    q: "사진이 밖으로 새면 어쩌지?",
    a: "포트폴리오 사용 여부와 저작권·초상권 조항이 들어간 계약서에 두 사람이 서명한 뒤에 일을 시작해요.",
  },
];

// 버튼 두 종류. 색만 바뀌고 움직이지 않는다
const primary =
  "inline-flex h-10 w-full items-center justify-center rounded-[4px] bg-ink px-6 text-sm font-medium text-white transition-colors duration-300 hover:bg-[#393c41] sm:w-[13rem]";
const secondary =
  "inline-flex h-10 w-full items-center justify-center rounded-[4px] bg-white px-6 text-sm font-medium text-[#393c41] transition-colors duration-300 hover:bg-[#eeeeee] sm:w-[13rem]";

const h2 = "text-[1.75rem] leading-[1.25] font-medium text-ink sm:text-[2.25rem]";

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
              <p className="max-w-md text-[0.95rem] leading-relaxed text-[#393c41]">
                같은 원본을 보정한 결과로 편집자를 고르고, 계약서와 선결제로 안심하고 맡기는 웨딩 보정 외주 플랫폼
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

        {/* 보정 비교: 서비스의 핵심을 실제 데이터로 */}
        <section aria-labelledby="compare-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto max-w-6xl px-5 py-20 md:px-8 lg:py-28">
            <div className="flex flex-col items-center gap-3 text-center">
              <h2 id="compare-heading" className={h2}>
                같은 원본, 편집자마다 다른 보정
              </h2>
              <p className="max-w-xl text-[0.95rem] leading-relaxed text-[#393c41]">
                편집자들이 같은 표준 원본을 각자 보정해 올려요. 디테일 확대를 누르면 피부결과 드레스 처리까지 같은 위치에서 비교해요.
              </p>
            </div>
            {compare && compare.tiles.length > 0 && (
              <div className="mt-10">
                <Lighttable
                  original={compare.original}
                  tiles={compare.tiles.slice(0, 3)}
                  focus={compare.focus}
                  tabs={<span className="font-semibold">본식 스냅 표준 원본</span>}
                  caption="원본은 AI로 만든 가상 인물이고, 얼굴이 나오지 않게 뒷모습으로 만들었어요. 보정본은 시연용 예시예요."
                />
              </div>
            )}
            <p className="mt-8 text-center">
              <Link
                href="/editors"
                className="text-sm text-[#5c5e62] underline-offset-4 transition-colors duration-300 hover:text-ink hover:underline"
              >
                촬영 종류별로 더 보기
              </Link>
            </p>
          </div>
        </section>

        {/* 외주를 망설이게 하는 세 가지 = 차별화 세 가지 */}
        <section aria-labelledby="worry-heading">
          <div className="mx-auto max-w-6xl px-5 py-20 md:px-8 lg:py-28">
            <h2 id="worry-heading" className={`${h2} text-center`}>
              외주를 망설이게 하는 세 가지
            </h2>
            <ul className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
              {WORRIES.map((w) => (
                <li key={w.q} className="flex flex-col gap-4">
                  <div className="relative aspect-[3/2] overflow-hidden rounded-xl">
                    <Image src={w.photo} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" quality={90} className="object-cover object-[50%_35%]" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-[1.1rem] font-medium text-ink">{w.q}</h3>
                    <p className="text-sm leading-[1.7] text-[#393c41]">{w.a}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 거래 순서 */}
        <section aria-labelledby="flow-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14 lg:py-28">
            <div className="flex flex-col gap-3">
              <h2 id="flow-heading" className={h2}>
                거래는 이렇게 흘러가요
              </h2>
              <p className="text-[0.95rem] leading-relaxed text-[#393c41]">돈은 작업 전에 플랫폼에 맡기고, 작가가 승인해야 편집자에게 정산돼요.</p>
            </div>
            <FlowList />
          </div>
        </section>

        {/* 모집 중인 프로젝트와 검색 (SRCH-01) */}
        <section aria-labelledby="projects-heading">
          <div className="mx-auto max-w-6xl px-5 py-20 md:px-8 lg:py-28">
            <div className="flex flex-col items-center gap-3 text-center">
              <h2 id="projects-heading" className={h2}>
                지금 모집 중인 프로젝트
              </h2>
              <p className="text-[0.95rem] text-[#393c41]">마감이 가까운 순서예요. 금액은 공개 예산이에요.</p>
            </div>
            <div className="mt-10 flex justify-center">
              <SearchBlock />
            </div>
            <ProjectCards projects={projects} viewer="guest" />
            <p className="mt-8 text-center">
              <Link
                href="/projects"
                className="text-sm text-[#5c5e62] underline-offset-4 transition-colors duration-300 hover:text-ink hover:underline"
              >
                프로젝트 전체 보기
              </Link>
            </p>
          </div>
        </section>

        {/* 마지막: 역할별 시작. 버튼은 둘 */}
        <section aria-labelledby="start-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-5 py-24 text-center md:px-8 lg:py-32">
            <div className="flex flex-col items-center gap-3">
              <h2 id="start-heading" className={h2}>
                어느 쪽으로 시작할까요?
              </h2>
              <p className="max-w-md text-[0.95rem] leading-relaxed text-[#393c41]">
                작가는 보정할 사진을 프로젝트로 올리고, 편집자는 표준 원본을 보정해 포트폴리오를 만들어요.
              </p>
            </div>
            <div className="flex w-full max-w-[20rem] flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row sm:gap-5">
              <Link href="/login?next=/projects/new" className={primary}>
                작가로 시작하기
              </Link>
              <Link href="/login" className={`${secondary} border border-[#d0d1d2]`}>
                편집자로 시작하기
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter className="border-[#eeeeee] bg-white" />
    </div>
  );
}
