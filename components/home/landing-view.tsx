import Image from "next/image";
import { Check } from "lucide-react";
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
// 야외 정원의 신부 전신 뒷모습 (얼굴 없음). 2026-12-17 실내 강당과 바닥 전선이 어색하다는 사용자 의견으로 바꿈
const DETAIL_POINTS: DetailPoint[] = [
  { label: "지나가는 하객", before: "뒤로 지나가는 하객", after: "지움", x: 9, y: 36, zoom: 1.6 },
  { label: "치마 흙 튐", before: "치마에 튄 흙", after: "깨끗한 새틴", x: 55, y: 81 },
  { label: "자락 흙 자국", before: "잔디에 끌린 흙 자국", after: "깨끗한 흰 자락", x: 40, y: 92 },
];

// 같은 원본, 편집자마다 다른 색감 (2026-12-17 사용자 요청). 사진은 scripts/make-landing-styles.mjs로 만든다.
// 이름은 시드 편집자의 스타일 태그와 같다 (lib/labels.ts STYLE_TAG_PRESETS)
const STYLE_SHOTS = [
  { label: "원본", src: "/samples/detail-garden-original.jpg" },
  { label: "편집자 A · 자연스러운", src: "/samples/style-garden-natural.jpg" },
  { label: "편집자 B · 화사한", src: "/samples/style-garden-bright.jpg" },
  { label: "편집자 C · 필름톤", src: "/samples/style-garden-film.jpg" },
];

// 계약서에 처음부터 들어 있는 조항 (DB 함수 create_contract의 조항 문구를 줄여서). 차별화 3 (2026-12-17 사용자 요청)
const CONTRACT_TERMS = [
  { title: "저작권은 작가에게", body: "보정 결과물의 저작권은 작가에게 있어요." },
  { title: "원본은 작업에만", body: "편집자는 원본과 결과물을 이 작업 밖에서 쓰거나 넘기지 않고, 작업이 끝나면 원본을 지워요." },
  { title: "포트폴리오는 작가가 정해요", body: "편집자가 결과물을 포트폴리오에 써도 되는지 프로젝트를 등록할 때 골라요." },
  { title: "납기와 수정 횟수", body: "납기일과 수정 요청 횟수(기본 2회)가 계약서에 적혀요. 서명한 뒤에는 고칠 수 없어요." },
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
          {/* 글과 버튼을 사진 위쪽 빈 벽에 모은다. 아래쪽 손(메모리카드)을 가리지 않게 (12/16 사용자 요청) */}
          <div className="mx-auto flex h-full max-w-6xl flex-col items-center px-5 pt-[5svh] text-center sm:pt-[12svh] md:px-8 lg:pt-[14svh]">
            <div className="flex flex-col items-center gap-4 sm:gap-5">
              {/* 흰 빛 대신 제목을 굵게 해 사진 위에서 또렷하게 (12/17 사용자 결정): 발표 자료 표지(맑은 고딕)와 비슷한 600, 설명은 400 그대로 */}
              <h1 className="text-[2rem] leading-[1.2] font-semibold tracking-[-0.01em] text-ink sm:text-[2.75rem] lg:text-[3rem]">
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

        {/* 보정 비교 (차별화 1, CMP-07): 같은 원본으로 편집자의 보정 실력과 스타일을 본다 (2026-12-17 사용자 요청) */}
        <section aria-labelledby="compare-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20 lg:py-28">
            <SectionHead id="compare-heading" title="같은 원본으로 보는 보정 실력과 스타일" link={{ href: "/editors", label: "편집자별 보정 비교" }}>
              <p className="max-w-[46rem] text-[0.9375rem] leading-[1.75] text-[#393c41] sm:text-base">
                편집자마다 같은 표준 원본을 보정해 올려요. 고친 곳을 확대해 비교하고 나에게 맞는 편집자를 고르세요.
              </p>
            </SectionHead>
            <div className="mt-10 lg:mt-14">
              <DetailFix
                original="/samples/detail-garden-original.jpg"
                edited="/samples/detail-garden-edited.jpg"
                points={DETAIL_POINTS}
                caption="사진은 AI로 만든 가상 인물이에요. 보정본은 시연용 예시예요."
              />
            </div>
            {/* 스타일 차이: 위는 실력(디테일), 여기는 취향(색감). 같은 원본 넷을 한 줄에 (휴대폰 2×2) */}
            <div className="mt-14 border-t border-[#d0d1d2] pt-10 lg:mt-20 lg:pt-14">
              <h3 className="text-[1.125rem] leading-snug font-semibold text-ink">같은 원본, 편집자마다 다른 스타일</h3>
              <p className="mt-2 text-[0.9375rem] leading-[1.75] text-[#393c41] sm:text-base">고친 곳은 같아도 색감과 분위기는 편집자마다 달라요. 내 사진과 어울리는 스타일을 고르세요.</p>
              <ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-4">
                {STYLE_SHOTS.map((shot) => (
                  <li key={shot.src}>
                    <figure>
                      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-[#e5e5e5]">
                        <Image src={shot.src} alt={`같은 원본의 ${shot.label} 보정본`} fill sizes="(min-width: 640px) 25vw, 50vw" className="object-cover" />
                      </div>
                      <figcaption className="mt-2.5 text-sm font-medium text-ink">{shot.label}</figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-[0.8125rem] text-[#5c5e62]">편집자 A·B·C의 보정본은 같은 사진에 색감만 달리 입힌 시연용 예시예요.</p>
            </div>
          </div>
        </section>

        {/* 사진 계약서 (차별화 3): 조항 4개를 줄 목록으로. 돈 보관 규칙도 여기에 (2026-12-17 사용자 요청) */}
        <section aria-labelledby="contract-heading">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20 lg:py-28">
            <SectionHead id="contract-heading" title="계약서로 안심하고 맡기세요">
              <p className="max-w-[46rem] text-[0.9375rem] leading-[1.75] text-[#393c41] sm:text-base">
                사진 외주에 필요한 조항이 처음부터 들어 있어요. 결제한 돈은 작가가 결과물을 승인할 때까지 플랫폼이 보관해요.
              </p>
            </SectionHead>
            <div className="mt-10 grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:mt-14 lg:gap-16">
              <ContractPaper />
              <dl className="border-t border-ink self-start">
                {CONTRACT_TERMS.map((t) => (
                  <div key={t.title} className="flex flex-col gap-2 border-b border-[#e4e4e4] py-5">
                    <dt className="text-[1.125rem] leading-snug font-semibold text-ink">{t.title}</dt>
                    <dd className="text-[0.9375rem] leading-[1.75] text-[#393c41] sm:text-base">{t.body}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        {/* 거래 순서 (차별화 2·3은 1단계 AI 견적, 4단계 사진 계약서) */}
        <section aria-labelledby="flow-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:px-8 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16 lg:py-28">
            <SectionHead id="flow-heading" title="거래 순서" className="self-start lg:sticky lg:top-10" />
            <FlowList />
          </div>
        </section>

        {/* 모집 중인 프로젝트와 검색 (SRCH-01) */}
        <section aria-labelledby="projects-heading">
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

// 계약서 그림: 거래 상세의 실제 계약서(app/deals/[id]/page.tsx)를 줄인 모양. 금액과 날짜는 예시 (2026-12-17 사용자 요청)
// 연회색 판 위에 흰 종이 한 장. 그림자 없이 가는 테두리만 (화면 설계 2-0)
function ContractPaper() {
  const rows = [
    ["작업", "본식 인물 보정 200장 · 보통"],
    ["금액", "600,000원"],
    ["납기", "원본 링크를 받은 날부터 7일"],
    ["수정", "2회까지"],
    ["포트폴리오", "사용 불가"],
  ];
  const clauses = ["보정 결과물의 저작권은 작가에게 있습니다.", "편집자는 원본과 결과물을 이 작업 밖에서 쓰지 않습니다.", "편집자는 작업이 끝나면 받은 원본을 지웁니다."];
  return (
    <figure className="self-start rounded-[12px] bg-[#f4f4f4] p-5 sm:p-8" aria-label="사진 보정 계약서 예시">
      <div className="rounded-[4px] border border-[#d0d1d2] bg-white px-5 py-6 sm:px-7 sm:py-7" aria-hidden="true">
        <p className="text-center text-[1.0625rem] font-semibold tracking-[0.2em] text-ink">사진 보정 계약서</p>
        <dl className="mt-5 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 border-t border-ink pt-4 text-[0.8125rem] leading-snug tabular-nums sm:text-[0.875rem]">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-[#5c5e62]">{k}</dt>
              <dd className="text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        <ol className="mt-4 list-decimal border-t border-[#e4e4e4] pt-3 pl-4 text-[0.8125rem] leading-[1.7] text-[#393c41] sm:text-[0.875rem]">
          {clauses.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#e4e4e4] pt-4">
          {["작가", "편집자"].map((who) => (
            <div key={who} className="flex flex-col gap-1.5">
              <span className="text-[0.75rem] text-[#5c5e62]">{who} 서명</span>
              <span className="flex items-center gap-1.5 border-b border-ink pb-1.5 text-[0.8125rem] font-medium text-ink">
                <Check className="size-3.5" strokeWidth={2.5} />
                서명 완료
              </span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-3 text-[0.8125rem] text-[#5c5e62]">계약서 예시. 금액과 조건은 프로젝트마다 달라요.</figcaption>
    </figure>
  );
}
