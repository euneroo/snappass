import { HomeView } from "@/components/home/home-view";
import { LandingView } from "@/components/home/landing-view";
import type { SampleProject } from "@/components/home/sample";
import { perUnitLabel, worksSummary } from "@/components/project-bits";
import { getViewer } from "@/lib/auth";
import { deadlineLabel } from "@/lib/dates";
import { labelOf, SHOOT_TYPE_OPTIONS } from "@/lib/labels";
import { recommendProjects, recruitingSoon, type ProjectRow } from "@/lib/projects";
import { DETAIL_FOCUS, getEditTiles, getSamplePhotos } from "@/lib/samples";
import { createClient } from "@/lib/supabase/server";

// 홈 (IA 홈). 로그인 전에는 랜딩 페이지, 로그인 뒤에는 역할에 따라 강조 버튼과 메뉴가 다르다 (AUTH-06, AUTH-09)
// 로그인 전·작가: 마감 가까운 모집 중 3개. 편집자: 추천 프로젝트 (REC-02, 규칙 0-1)
export default async function Home() {
  const { viewer, unread, me } = await getViewer();

  let rows: ProjectRow[] = [];
  let needsProfile = false;
  if (viewer === "editor" && me) {
    const supabase = await createClient();
    const [{ data: ep }, { data: applied }] = await Promise.all([
      supabase.from("editor_profiles").select("main_shoot_type, work_types").eq("user_id", me.id).maybeSingle(),
      supabase.from("applications").select("project_id").eq("editor_id", me.id),
    ]);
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

  // 첫 화면 보정 비교: 본식 스냅 원본과 보정본 3장 (CMP-03, CMP-06)
  const photo = (await getSamplePhotos()).find((p) => p.shoot_type === "ceremony");
  const compare = photo
    ? { original: { url: photo.preview_url, title: photo.title }, tiles: await getEditTiles(photo.id), focus: DETAIL_FOCUS.ceremony }
    : undefined;

  // 로그인 전에는 랜딩 페이지 (AUTH-09)
  if (viewer === "guest") return <LandingView projects={projects} compare={compare} />;
  return <HomeView viewer={viewer} unread={unread} projects={projects} needsProfile={needsProfile} compare={compare} />;
}
