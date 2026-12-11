import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageShell, PageTitle } from "@/components/page-shell";
import { ProjectListRow } from "@/components/project-bits";
import { requireMe } from "@/lib/auth";
import { PROJECT_COLUMNS, publicStatus, sortWorks, type ProjectRow } from "@/lib/projects";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "북마크 · 스냅패스" };

// 내 북마크 (IA /me/bookmarks). 숨긴(삭제된) 프로젝트는 빼고 보여 준다
export default async function BookmarksPage() {
  const me = await requireMe("/me/bookmarks");
  const supabase = await createClient();
  const { data } = await supabase
    .from("bookmarks")
    .select(`created_at, project:projects(${PROJECT_COLUMNS})`)
    .eq("user_id", me.id)
    .order("created_at", { ascending: false });
  const rows = ((data ?? []) as unknown as { project: ProjectRow | null }[])
    .map((b) => b.project)
    .filter((p): p is ProjectRow => !!p && !p.deleted_at)
    .map(sortWorks);

  return (
    <PageShell width="narrow">
      <PageTitle title="북마크" />
      <div className="mt-6">
        {rows.length === 0 ? (
          <EmptyState title="저장한 프로젝트가 없어요">
            <p>프로젝트 상세에서 북마크를 누르면 여기에 모여요.</p>
            <Link href="/projects" className="mt-3 inline-block font-semibold text-brand underline underline-offset-4">
              프로젝트 찾기
            </Link>
          </EmptyState>
        ) : (
          <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
            {rows.map((p) => (
              <ProjectListRow key={p.id} p={p} status={publicStatus(p)} />
            ))}
          </ul>
        )}
      </div>
    </PageShell>
  );
}
