import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/page-shell";
import { OutlineBadge, perUnitLabel, ProjectListRow, StatusBadge } from "@/components/project-bits";
import { getMe } from "@/lib/auth";
import { deadlineLabel, monthDay } from "@/lib/dates";
import { DIFFICULTY_EXAMPLES, labelOf, SHOOT_TYPE_OPTIONS, WORK_TYPE_OPTIONS } from "@/lib/labels";
import { netOf, won } from "@/lib/money";
import { getProject, ownerStatus, publicStatus, recommendProjects } from "@/lib/projects";
import { createClient } from "@/lib/supabase/server";
import { ApplyPanel } from "./apply-panel";
import { BookmarkButton } from "./bookmark-button";
import { OwnerActions } from "@/app/me/projects/owner-actions";

export async function generateMetadata(props: PageProps<"/projects/[id]">): Promise<Metadata> {
  const p = await getProject((await props.params).id);
  return { title: p && !p.deleted_at ? `${p.title} · 스냅패스` : "프로젝트 · 스냅패스" };
}

// 프로젝트 상세 (IA /projects/[id], SRCH-08, APP-01~08, REC-01, 화면 설계 4장)
export default async function ProjectPage(props: PageProps<"/projects/[id]">) {
  const { id } = await props.params;
  const [project, me] = await Promise.all([getProject(id), getMe()]);
  if (!project) notFound();
  const isOwner = me?.id === project.client_id;
  if (project.deleted_at && !isOwner) notFound();

  const supabase = await createClient();
  const isEditor = me?.role === "editor";
  const [countRes, myAppRes, bookmarkRes, editorRes, similar] = await Promise.all([
    supabase.rpc("application_count", { p_project_id: id }),
    isEditor
      ? supabase.from("applications").select("id, status").eq("project_id", id).eq("editor_id", me!.id).maybeSingle()
      : Promise.resolve({ data: null }),
    isEditor
      ? supabase.from("bookmarks").select("project_id").eq("project_id", id).eq("user_id", me!.id).maybeSingle()
      : Promise.resolve({ data: null }),
    isEditor
      ? supabase.from("editor_profiles").select("is_available").eq("user_id", me!.id).maybeSingle()
      : Promise.resolve({ data: null }),
    recommendProjects({ shootType: project.shoot_type, workTypes: project.works.map((w) => w.work_type), excludeIds: [id] }),
  ]);

  const applicants = (countRes.data as number | null) ?? 0;
  const status = isOwner ? ownerStatus(project) : publicStatus(project);
  const unit = perUnitLabel(project.budget, project.works);
  const studio = project.client?.client_profiles?.studio_name ?? project.client?.name ?? "";

  return (
    <PageShell>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-12">
        <article className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={status} />
            {project.difficulty === "hard" && <OutlineBadge>까다로움</OutlineBadge>}
            {project.work_days <= 3 && <OutlineBadge>3일 이내</OutlineBadge>}
          </div>
          <h1 className="mt-3 text-[1.6rem] leading-snug font-bold tracking-[-0.03em]">{project.title}</h1>
          <p className="mt-2 text-sm text-zinc-600">
            {labelOf(SHOOT_TYPE_OPTIONS, project.shoot_type)} · {studio} · {monthDay(project.created_at)} 등록
          </p>

          <section aria-labelledby="works-h" className="mt-8 rounded-md border border-zinc-200 bg-white">
            <h2 id="works-h" className="border-b border-zinc-200 px-5 py-3 text-sm font-semibold">
              맡길 작업
            </h2>
            <dl className="divide-y divide-zinc-100 text-[0.95rem]">
              {project.works.map((w) => (
                <div key={w.work_type} className="flex justify-between gap-4 px-5 py-3">
                  <dt>{labelOf(WORK_TYPE_OPTIONS, w.work_type)}</dt>
                  <dd className="tabular-nums">
                    {w.quantity.toLocaleString("ko-KR")}
                    {w.work_type === "reels" ? "편" : "장"}
                  </dd>
                </div>
              ))}
              <div className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:justify-between sm:gap-4">
                <dt>난이도</dt>
                <dd className="text-zinc-700 sm:text-right">
                  <span className="font-semibold text-zinc-900">{project.difficulty === "hard" ? "까다로움" : "보통"}</span>
                  {" — "}
                  {project.works.map((w) => DIFFICULTY_EXAMPLES[w.work_type]?.[project.difficulty]).join(" / ")}
                </dd>
              </div>
              <div className="flex justify-between gap-4 px-5 py-3">
                <dt>포트폴리오 사용</dt>
                <dd>{project.allow_portfolio ? "허용" : "안 됨"}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="desc-h" className="mt-8">
            <h2 id="desc-h" className="text-sm font-semibold">
              설명
            </h2>
            <p className="mt-3 text-[0.95rem] leading-relaxed whitespace-pre-line text-zinc-800">{project.description}</p>
          </section>
        </article>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-md border border-zinc-200 bg-white p-5">
            <dl className="flex flex-col gap-1 tabular-nums">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-sm text-zinc-600">공개 예산</dt>
                <dd className="text-xl font-bold tracking-[-0.02em]">{won(project.budget)}</dd>
              </div>
              {unit && <p className="text-right text-sm text-zinc-600">{unit}</p>}
              {me?.role !== "client" && (
                <div className="mt-2 flex items-baseline justify-between gap-3">
                  <dt className="text-sm text-zinc-600">
                    예상 수령액
                    <span className="block text-xs text-zinc-500">수수료 10%를 뺀 금액</span>
                  </dt>
                  <dd className="font-semibold">{won(netOf(project.budget))}</dd>
                </div>
              )}
            </dl>
            <dl className="mt-4 flex flex-col gap-2 border-t border-zinc-200 pt-4 text-[0.95rem]">
              <Row k="작업일" v={`원본 받은 뒤 ${project.work_days}일`} />
              <Row k="수정" v={`${project.revision_limit}회까지`} />
              <Row k="마감" v={deadlineLabel(project.recruit_end_at)} />
              <Row k="지원자" v={`${applicants}명`} />
            </dl>

            <div className="mt-5 flex flex-col gap-2">
              {isOwner ? (
                <OwnerActions
                  projectId={project.id}
                  status={status}
                  applicants={applicants}
                  layout="stack"
                />
              ) : (
                <ApplyPanel
                  project={{ id: project.id, budget: project.budget, work_days: project.work_days, revision_limit: project.revision_limit, difficulty: project.difficulty }}
                  viewer={!me?.role ? "guest" : me.role}
                  status={status}
                  startDay={monthDay(project.recruit_start_at)}
                  applied={!!myAppRes.data}
                  available={(editorRes.data as { is_available: boolean } | null)?.is_available ?? false}
                />
              )}
              {isEditor && <BookmarkButton projectId={project.id} on={!!bookmarkRes.data} />}
            </div>
            {me?.role !== "client" && <p className="mt-4 text-xs text-zinc-500">세금은 별도로 처리될 수 있어요.</p>}
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section aria-labelledby="similar-h" className="mt-14">
          <h2 id="similar-h" className="text-lg font-bold tracking-[-0.02em]">
            비슷한 프로젝트
          </h2>
          <ul className="mt-4 divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
            {similar.map((p) => (
              <ProjectListRow key={p.id} p={p} status={publicStatus(p)} />
            ))}
          </ul>
        </section>
      )}

    </PageShell>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-zinc-600">{k}</dt>
      <dd className="tabular-nums">{v}</dd>
    </div>
  );
}
