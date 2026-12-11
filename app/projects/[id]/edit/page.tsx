import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageShell, PageTitle } from "@/components/page-shell";
import { requireMe } from "@/lib/auth";
import { kstDate } from "@/lib/dates";
import { getProject } from "@/lib/projects";
import { createClient } from "@/lib/supabase/server";
import { updateProject } from "../../actions";
import { NotForYou } from "../../not-for-you";
import { ProjectForm } from "../../project-form";

export const metadata: Metadata = { title: "프로젝트 수정 · 스냅패스" };

// 프로젝트 수정 (IA /projects/[id]/edit, PRJ-08~10). 지원이 들어왔으면 제목·설명·마감일만
export default async function EditProjectPage(props: PageProps<"/projects/[id]/edit">) {
  const { id } = await props.params;
  const me = await requireMe(`/projects/${id}/edit`);
  const project = await getProject(id);
  if (!project || project.deleted_at) notFound();
  if (me.role !== "client" || project.client_id !== me.id) return <NotForYou />;

  const supabase = await createClient();
  const { count } = await supabase
    .from("applications")
    .select("id", { count: "exact", head: true })
    .eq("project_id", id);
  const locked = (count ?? 0) > 0;

  if (project.status !== "recruiting") {
    return (
      <PageShell width="form">
        <PageTitle eyebrow="작가" title="프로젝트 수정" />
        <p className="mt-6 text-[0.95rem] text-zinc-700">모집 중인 프로젝트만 고칠 수 있어요.</p>
      </PageShell>
    );
  }

  return (
    <PageShell width="form">
      <PageTitle eyebrow="작가" title="프로젝트 수정" />
      <ProjectForm
        action={updateProject.bind(null, id, locked)}
        mode="edit"
        locked={locked}
        today={kstDate(new Date())}
        initial={{
          title: project.title,
          shoot_type: project.shoot_type,
          description: project.description,
          works: project.works,
          difficulty: project.difficulty,
          revision_limit: project.revision_limit,
          allow_portfolio: project.allow_portfolio,
          work_days: project.work_days,
          budget: project.budget,
          recruit_start: kstDate(project.recruit_start_at),
          recruit_end: kstDate(project.recruit_end_at),
        }}
      />
    </PageShell>
  );
}
