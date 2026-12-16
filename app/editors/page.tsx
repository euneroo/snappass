import type { Metadata } from "next";
import Link from "next/link";
import { Lighttable } from "@/components/compare/lighttable";
import { EmptyState, PageShell, PageTitle } from "@/components/page-shell";
import { Avatar } from "@/components/avatar";
import { OutlineBadge } from "@/components/project-bits";
import { labelOf, SHOOT_TYPE_OPTIONS, WORK_TYPE_OPTIONS, type ShootType } from "@/lib/labels";
import { averageRatings, DETAIL_FOCUS, getEditTiles, getSamplePhotos } from "@/lib/samples";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "편집자 · 보정 비교 · 스냅패스",
  description: "같은 표준 원본으로 편집자마다 손 많이 가는 디테일을 어떻게 처리했는지 확인해요.",
};

type EditorRow = {
  user_id: string;
  is_available: boolean;
  main_shoot_type: ShootType | null;
  work_types: string[];
  style_tags: string[] | null;
  career_years: number;
  photo_price: number | null;
  profile: { name: string; avatar_url: string | null } | null;
};

// 편집자 목록·보정 비교 (IA /editors, CMP-01·03·04·06). 로그인 없이 본다.
export default async function EditorsPage(props: PageProps<"/editors">) {
  const sp = await props.searchParams;
  const photos = await getSamplePhotos();
  const type = (typeof sp.type === "string" && photos.some((p) => p.shoot_type === sp.type) ? sp.type : photos[0]?.shoot_type) as
    | ShootType
    | undefined;
  const photo = photos.find((p) => p.shoot_type === type);
  const tiles = photo ? await getEditTiles(photo.id) : [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("editor_profiles")
    .select("user_id, is_available, main_shoot_type, work_types, style_tags, career_years, photo_price, profile:profiles!editor_profiles_user_id_fkey(name, avatar_url)");
  const editors = (data ?? []) as unknown as EditorRow[];
  const ratings = await averageRatings(editors.map((e) => e.user_id));
  const { data: editCounts } = await supabase.from("sample_edits").select("editor_id");
  const countOf = (id: string) => (editCounts ?? []).filter((e) => e.editor_id === id).length;
  // 보정본이 한 장도 없는 편집자는 목록에서 뺀다. 공개 프로필 주소로는 그대로 볼 수 있다 (IA v0.8, CMP-03)
  const sorted = editors.filter((e) => countOf(e.user_id) > 0).sort((a, b) => countOf(b.user_id) - countOf(a.user_id) || Number(b.is_available) - Number(a.is_available));

  return (
    <PageShell>
      <PageTitle title="표준 원본 보정 비교" />

      <div className="mt-8">
        {photo ? (
          <Lighttable
            original={{ url: photo.preview_url, title: photo.title }}
            tiles={tiles}
            focus={DETAIL_FOCUS[photo.shoot_type]}
            tabs={
              <nav aria-label="촬영 종류">
                <ul className="flex flex-wrap gap-x-4 gap-y-1">
                  {photos.map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/editors?type=${p.shoot_type}`}
                        scroll={false}
                        aria-current={p.shoot_type === type ? "page" : undefined}
                        className={cn(
                          "inline-flex min-h-9 items-center border-b-2 pb-0.5",
                          p.shoot_type === type ? "border-white font-semibold" : "border-transparent text-white/80 hover:text-white",
                        )}
                      >
                        {labelOf(SHOOT_TYPE_OPTIONS, p.shoot_type)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            }
            caption={
              <>
                원본은 AI로 만든 가상 인물이고, 얼굴이 나오지 않게 뒷모습으로 만들었어요. 보정본은 시연용 예시예요.{" "}
                <a href={photo.original_url} download className="underline underline-offset-4">
                  고화질 원본 내려받기
                </a>
              </>
            }
          />
        ) : (
          <EmptyState title="표준 원본을 준비하고 있어요" />
        )}
      </div>

      <section className="mt-12">
        <h2 className="text-[1.25rem] leading-snug font-semibold">편집자 {sorted.length}명</h2>
        {sorted.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="아직 등록한 편집자가 없어요" />
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[#e4e4e4] border-y border-t-ink border-b-[#e4e4e4]">
            {sorted.map((e) => {
              const r = ratings.get(e.user_id);
              const n = countOf(e.user_id);
              return (
                <li key={e.user_id}>
                  {/* 휴대폰: 사진 | 이름·작업·단가가 한 칸에 왼쪽 정렬. sm부터: 단가·별점을 오른쪽 칸으로 */}
                  <Link
                    href={`/users/${e.user_id}`}
                    className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
                  >
                    <div className="row-span-2 self-start sm:row-span-1 sm:self-center">
                      <Avatar url={e.profile?.avatar_url ?? null} name={e.profile?.name ?? "편"} />
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        <span className="group-hover:underline group-hover:underline-offset-4">{e.profile?.name ?? "편집자"}</span>
                        {!e.is_available && <OutlineBadge>작업 쉬는 중</OutlineBadge>}
                      </span>
                      <span className="text-sm text-zinc-600">
                        {e.style_tags?.length ? `${e.style_tags.slice(0, 3).join(", ")} 스타일, ` : ""}경력 {e.career_years}년
                      </span>
                      <span className="text-sm text-zinc-500">
                        {e.work_types.map((w) => labelOf(WORK_TYPE_OPTIONS, w)).join(", ") || "작업 미입력"}
                      </span>
                    </div>
                    <div className="col-start-2 flex flex-col text-sm text-zinc-600 tabular-nums sm:col-start-3 sm:items-end">
                      <span className="font-semibold text-zinc-900">
                        {e.photo_price ? `장당 ${e.photo_price.toLocaleString("ko-KR")}원부터` : "단가 미입력"}
                      </span>
                      <span>
                        {r ? `★ ${r.avg.toFixed(1)} 리뷰 ${r.n}개` : "아직 리뷰 없음"}, 보정본 {n}장
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </PageShell>
  );
}
