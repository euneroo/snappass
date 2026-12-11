import type { Metadata } from "next";
import { PageShell, PageTitle } from "@/components/page-shell";
import { requireMe } from "@/lib/auth";
import { addDays, kstDate } from "@/lib/dates";
import { createProject } from "../actions";
import { ProjectForm } from "../project-form";
import { NotForYou } from "../not-for-you";

export const metadata: Metadata = { title: "프로젝트 등록 · 스냅패스" };

// 프로젝트 등록 (IA /projects/new, PRJ-01~05, 화면 설계 5장)
export default async function NewProjectPage() {
  const me = await requireMe("/projects/new");
  if (me.role !== "client") return <NotForYou />;

  const today = kstDate(new Date());
  const in7 = addDays(today, 7);
  return (
    <PageShell width="form">
      <PageTitle eyebrow="작가" title="프로젝트 등록" />
      <ProjectForm
        action={createProject}
        mode="create"
        today={today}
        initial={{
          title: "",
          shoot_type: "",
          description: "",
          works: [],
          difficulty: "normal",
          revision_limit: 2,
          allow_portfolio: false,
          work_days: null,
          budget: null,
          recruit_start: today,
          recruit_end: in7,
        }}
      />
    </PageShell>
  );
}
