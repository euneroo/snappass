import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageShell } from "@/components/page-shell";
import { ProjectListRow } from "@/components/project-bits";
import { getMe } from "@/lib/auth";
import { DEFAULT_STATUS, listProjects, PAGE_SIZE, parseListQuery, publicStatus, type ListQuery } from "@/lib/projects";
import { ListControls } from "./filters";

export const metadata: Metadata = { title: "프로젝트 찾기 · 스냅패스" };

// 프로젝트 목록 (IA /projects, SRCH-01~07). 조건은 모두 주소에 남는다
export default async function ProjectsPage(props: PageProps<"/projects">) {
  const query = parseListQuery(await props.searchParams);
  const [{ rows, total }, me] = await Promise.all([listProjects(query), getMe()]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeCount = countActive(query);

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[1.625rem] leading-[1.3] font-medium sm:text-[2rem]">프로젝트 찾기</h1>
        <p className="text-sm text-zinc-600 tabular-nums">총 {total.toLocaleString("ko-KR")}개</p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-x-10">
        <ListControls key={JSON.stringify(query)} query={query} activeCount={activeCount} />

        <section aria-label="프로젝트 목록" className="min-w-0">
          {rows.length > 0 ? (
            <ul className="divide-y divide-[#e4e4e4] border-y border-t-ink border-b-[#e4e4e4]">
              {rows.map((p) => (
                <ProjectListRow key={p.id} p={p} status={publicStatus(p)} />
              ))}
            </ul>
          ) : activeCount > 0 ? (
            <EmptyState title="조건에 맞는 프로젝트가 없어요">
              <p>필터를 줄여 보세요.</p>
              <Link href="/projects" className="mt-3 inline-block font-semibold text-brand underline underline-offset-4">
                필터 초기화
              </Link>
            </EmptyState>
          ) : (
            <EmptyState title="지금 모집 중인 프로젝트가 없어요">
              {me?.role === "client" && (
                <Link href="/projects/new" className="font-semibold text-brand underline underline-offset-4">
                  프로젝트 등록하기
                </Link>
              )}
            </EmptyState>
          )}

          {pages > 1 && <Pagination query={query} pages={pages} />}
        </section>
      </div>
    </PageShell>
  );
}

function countActive(q: ListQuery) {
  const statusChanged =
    q.status.length !== DEFAULT_STATUS.length || !DEFAULT_STATUS.every((s) => q.status.includes(s));
  return (
    (q.q ? 1 : 0) + q.shoot.length + q.work.length + (q.min != null ? 1 : 0) + (q.max != null ? 1 : 0) +
    (q.from ? 1 : 0) + (q.to ? 1 : 0) + (statusChanged ? 1 : 0)
  );
}

function hrefFor(q: ListQuery, page: number) {
  const sp = new URLSearchParams();
  if (q.q) sp.set("q", q.q);
  q.shoot.forEach((v) => sp.append("shoot", v));
  q.work.forEach((v) => sp.append("work", v));
  if (q.min != null) sp.set("min", String(q.min));
  if (q.max != null) sp.set("max", String(q.max));
  if (q.from) sp.set("from", q.from);
  if (q.to) sp.set("to", q.to);
  q.status.forEach((v) => sp.append("status", v));
  if (q.sort !== "latest") sp.set("sort", q.sort);
  if (page > 1) sp.set("page", String(page));
  const s = sp.toString();
  return s ? `/projects?${s}` : "/projects";
}

function Pagination({ query, pages }: { query: ListQuery; pages: number }) {
  const current = Math.min(query.page, pages);
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === pages || Math.abs(n - current) <= 2,
  );
  return (
    <nav aria-label="쪽 번호" className="mt-6 flex justify-center">
      <ul className="flex items-center gap-1 tabular-nums">
        {current > 1 && (
          <li>
            <Link href={hrefFor(query, current - 1)} className="inline-flex size-10 items-center justify-center rounded-md hover:bg-zinc-200/60" aria-label="이전 쪽">‹</Link>
          </li>
        )}
        {nums.map((n, i) => (
          <li key={n} className="flex items-center gap-1">
            {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-zinc-400">…</span>}
            <Link
              href={hrefFor(query, n)}
              aria-current={n === current ? "page" : undefined}
              className={
                n === current
                  ? "inline-flex size-10 items-center justify-center rounded-md bg-zinc-900 font-semibold text-white"
                  : "inline-flex size-10 items-center justify-center rounded-md hover:bg-zinc-200/60"
              }
            >
              {n}
            </Link>
          </li>
        ))}
        {current < pages && (
          <li>
            <Link href={hrefFor(query, current + 1)} className="inline-flex size-10 items-center justify-center rounded-md hover:bg-zinc-200/60" aria-label="다음 쪽">›</Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
