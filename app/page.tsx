import { HomeView } from "@/components/home/home-view";
import { LandingView } from "@/components/home/landing-view";
import type { SampleProject } from "@/components/home/sample";
import { perUnitLabel, worksSummary } from "@/components/project-bits";
import { getViewer } from "@/lib/auth";
import { clientTasks, editorTasks, type HomeTask } from "@/lib/home-tasks";
import { deadlineLabel } from "@/lib/dates";
import { labelOf, SHOOT_TYPE_OPTIONS } from "@/lib/labels";
import { recommendProjects, recruitingSoon, type ProjectRow } from "@/lib/projects";
import { DETAIL_FOCUS, getEditTiles, getSamplePhotos } from "@/lib/samples";
import { createClient } from "@/lib/supabase/server";

// 홈 (IA 홈). 로그인 전에는 랜딩 페이지, 로그인 뒤에는 역할별 홈: 맨 위에 내 할 일 (AUTH-06, AUTH-09, PRD 결정 기록 2026-12-16)
// 로그인 전·작가: 마감 가까운 모집 중 3개. 편집자: 추천 프로젝트 (REC-02, 규칙 0-1)
export default async function Home() {
  const { viewer, unread, me } = await getViewer();

  let rows: ProjectRow[] = [];
  let needsProfile = false;
  let needsSamples = false;
  let tasks: HomeTask[] = [];
  if (viewer === "editor" && me) {
    const supabase = await createClient();
    const [{ data: ep }, { data: applied }, { count: samples }, t] = await Promise.all([
      supabase.from("editor_profiles").select("main_shoot_type, work_types").eq("user_id", me.id).maybeSingle(),
      supabase.from("applications").select("project_id").eq("editor_id", me.id),
      supabase.from("sample_edits").select("id", { count: "exact", head: true }).eq("editor_id", me.id),
      editorTasks(me.id),
    ]);
    tasks = t;
    needsSamples = (samples ?? 0) === 0;
    if (ep?.main_shoot_type && ep.work_types?.length) {
      rows = await recommendProjects({
        shootType: ep.main_shoot_type,
        workTypes: ep.work_types,
        excludeIds: (applied ?? []).map((a) => a.project_id),
        limit: 3,
      });
      if (rows.length === 0) rows = await recruitingSoon(3);
    } else {
      needsProfile = true;
      rows = await recruitingSoon(3);
    }
  } else if (viewer === "client" && me) {
    [rows, tasks] = await Promise.all([recruitingSoon(3), clientTasks(me.id)]);
  } else {
    rows = await recruitingSoon(3);
  }

  const projects: SampleProject[] = rows.map((p) => ({
    id: p.id,
    title: p.title,
    shootType: labelOf(SHOOT_TYPE_OPTIONS, p.shoot_type),
    works: worksSummary(p.works, true),
    difficulty: p.difficulty === "hard" ? "까다로움" : "보통",
    within3Days: p.work_days <= 3,
    budget: p.budget,
    perPhoto: perUnitLabel(p.budget, p.works),
    revisions: p.revision_limit,
    deadline: deadlineLabel(p.recruit_end_at),
  }));

  if (viewer !== "guest") {
    return <HomeView viewer={viewer} unread={unread} projects={projects} tasks={tasks} needsProfile={needsProfile} needsSamples={needsSamples} />;
  }

  // 랜딩의 보정 비교: 본식 스냅 원본과 보정본 3장 (CMP-03, CMP-06)
  const photo = (await getSamplePhotos()).find((p) => p.shoot_type === "ceremony");
  const compare = photo
    ? { original: { url: photo.preview_url, title: photo.title }, tiles: await getEditTiles(photo.id), focus: DETAIL_FOCUS.ceremony }
    : undefined;

  // 로그인 전에는 랜딩 페이지 (AUTH-09)
  return <LandingView projects={projects} compare={compare} />;
}
