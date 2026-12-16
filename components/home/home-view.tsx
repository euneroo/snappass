import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { StatusBadge } from "@/components/project-bits";
import type { HomeTask } from "@/lib/home-tasks";
import { cn } from "@/lib/utils";
import { inkButton, ProjectCards, SearchBlock, SectionHead, SiteFooter } from "./parts";
import type { SampleProject, Viewer } from "./sample";

// 로그인 뒤 홈 (IA 홈, 화면 설계 2-1, PRD 결정 기록 2026-12-16).
// 서비스 소개는 랜딩에만 두고, 여기서는 "할 일"을 맨 위에 둔다. 그 아래 작가는 모집 중, 편집자는 추천 프로젝트(REC-02).
// 모양은 랜딩과 같은 규칙(화면 설계 2-0): 흰 바탕과 #F4F4F4 띠, 먹색 버튼 하나.

const MAX_TASKS = 8;

export function HomeView({
  viewer,
  unread = 0,
  projects,
  tasks = [],
  needsProfile = false,
  needsSamples = false,
}: {
  viewer: Viewer;
  unread?: number;
  projects: SampleProject[];
  tasks?: HomeTask[];
  needsProfile?: boolean;
  needsSamples?: boolean;
}) {
  const isEditor = viewer === "editor";
  const shown = tasks.slice(0, MAX_TASKS);
  return (
    <div className="flex min-h-full flex-1 flex-col bg-white text-ink">
      <SiteHeader viewer={viewer} unread={unread} />
      <main className="flex-1">
        <section aria-labelledby="todo-heading" className="mx-auto max-w-6xl px-5 pt-10 pb-14 md:px-8 lg:pt-14 lg:pb-20">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 id="todo-heading" className="text-[1.75rem] leading-[1.25] font-medium sm:text-[2.1rem]">
              할 일
            </h1>
            <Link href={isEditor ? "/projects" : "/projects/new"} className={cn(inkButton, "w-auto sm:w-auto")}>
              {isEditor ? "프로젝트 찾기" : "프로젝트 등록하기"}
            </Link>
          </div>

          {shown.length === 0 ? (
            <div className="mt-6 border-y border-zinc-200 py-10">
              <p className="font-medium">{isEditor ? "진행 중인 작업이 없어요." : "진행 중인 거래가 없어요."}</p>
              <p className="mt-1 text-[0.95rem] text-[#393c41]">
                {isEditor ? "모집 중인 프로젝트에 지원하면 결과가 여기에 와요." : "프로젝트를 올리면 지원자와 거래가 여기에 모여요."}
              </p>
            </div>
          ) : (
            <ul className="mt-6 divide-y divide-zinc-200 border-y border-zinc-200">
              {shown.map((t) => (
                <li key={t.key}>
                  <Link
                    href={t.href}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-4 transition-colors hover:bg-[#f7f7f6] sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:px-2"
                  >
                    <span className={cn("col-start-1 row-start-1 text-[0.95rem]", t.mine ? "font-semibold text-ink" : "text-zinc-600")}>{t.stage}</span>
                    <span className="col-span-2 row-start-2 flex min-w-0 items-center gap-3 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                      <StatusBadge status={t.status} />
                      <span className="truncate text-[0.95rem] text-zinc-800 group-hover:underline group-hover:underline-offset-4">{t.title}</span>
                    </span>
                    <span
                      className={cn(
                        "col-start-2 row-start-1 inline-flex items-center gap-0.5 justify-self-end text-sm sm:col-start-3",
                        t.mine ? "font-medium text-ink" : "text-zinc-500",
                      )}
                    >
                      {t.cta}
                      <ChevronRight aria-hidden className="size-4" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {tasks.length > MAX_TASKS && (
            <p className="mt-3 text-sm">
              <Link href={isEditor ? "/me/applications" : "/me/projects"} className="text-[#5c5e62] underline underline-offset-4 hover:text-ink">
                {tasks.length - MAX_TASKS}개 더 보기
              </Link>
            </p>
          )}

          {isEditor && needsSamples && (
            <p className="mt-6 text-[0.95rem] text-[#393c41]">
              보정본을 올리면 작가가 지원자를 비교할 때 내 보정본이 보여요.{" "}
              <Link href="/me#samples" className="font-medium text-ink underline underline-offset-4">
                보정본 올리기
              </Link>
            </p>
          )}
        </section>

        {/* 프로젝트 찾기와 묶음 (SRCH-01, REC-02) */}
        <section aria-labelledby="projects-heading" className="bg-[#f4f4f4]">
          <div className="mx-auto max-w-6xl px-5 py-14 md:px-8 lg:py-20">
            <SectionHead
              id="projects-heading"
              title={isEditor ? "추천 프로젝트" : "모집 중인 프로젝트"}
              link={{ href: "/projects", label: "전체 보기" }}
            >
              {isEditor && needsProfile && (
                <p className="text-[0.95rem] text-[#393c41]">
                  프로필에 할 수 있는 작업과 주 촬영 종류를 넣으면 맞는 프로젝트를 골라 드려요.{" "}
                  <Link href="/me" className="font-medium text-ink underline underline-offset-4">
                    프로필 채우기
                  </Link>
                </p>
              )}
            </SectionHead>
            <div className="mt-8">
              <SearchBlock />
            </div>
            <ProjectCards projects={projects} viewer={viewer} />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
