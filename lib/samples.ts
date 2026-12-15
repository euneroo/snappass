import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ShootType } from "@/lib/labels";

// 표준 원본과 편집자 보정본 (CMP-01~06, ERD sample_photos·sample_edits)

export type SamplePhoto = {
  id: string;
  shoot_type: ShootType;
  title: string;
  preview_url: string;
  original_url: string;
};

export type EditTile = {
  editorId: string;
  name: string;
  avatarUrl: string | null;
  tags: string[];
  photoPrice: number | null;
  rating: { avg: number; n: number } | null;
  imageUrl: string;
  demo: boolean; // 시드로 넣은 시연용 보정본 (CMP-06)
};

// 시연용 보정본은 `{편집자 id}/demo/…` 경로에 둔다. 화면에서 "시연용 예시"를 붙이는 기준
export const isDemoEdit = (url: string) => url.includes("/demo/");

export async function getSamplePhotos(): Promise<SamplePhoto[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("sample_photos")
    .select("id, shoot_type, title, preview_url, original_url")
    .order("sort_order");
  return (data ?? []) as SamplePhoto[];
}

export async function averageRatings(ids: string[]) {
  const map = new Map<string, { avg: number; n: number }>();
  if (!ids.length) return map;
  const supabase = await createClient();
  const { data } = await supabase.from("reviews").select("reviewee_id, rating").in("reviewee_id", ids);
  const sums = new Map<string, number[]>();
  for (const r of data ?? []) sums.set(r.reviewee_id, [...(sums.get(r.reviewee_id) ?? []), r.rating]);
  for (const [id, rs] of sums) map.set(id, { avg: rs.reduce((a, b) => a + b, 0) / rs.length, n: rs.length });
  return map;
}

type EditRow = {
  editor_id: string;
  image_url: string;
  created_at: string;
  editor: {
    name: string;
    avatar_url: string | null;
    editor_profiles: { style_tags: string[] | null; photo_price: number | null } | null;
  } | null;
};

// 한 표준 원본의 보정본들. editorIds를 주면 그 편집자들만 (지원자 비교, CMP-05)
export async function getEditTiles(samplePhotoId: string, editorIds?: string[]): Promise<EditTile[]> {
  const supabase = await createClient();
  let q = supabase
    .from("sample_edits")
    .select("editor_id, image_url, created_at, editor:profiles!sample_edits_editor_id_fkey(name, avatar_url, editor_profiles(style_tags, photo_price))")
    .eq("sample_photo_id", samplePhotoId)
    .order("created_at");
  if (editorIds) q = q.in("editor_id", editorIds.length ? editorIds : ["00000000-0000-0000-0000-000000000000"]);
  const { data } = await q;
  const rows = (data ?? []) as unknown as EditRow[];
  const ratings = await averageRatings(rows.map((r) => r.editor_id));
  return rows.map((r) => ({
    editorId: r.editor_id,
    name: r.editor?.name ?? "편집자",
    avatarUrl: r.editor?.avatar_url ?? null,
    tags: r.editor?.editor_profiles?.style_tags ?? [],
    photoPrice: r.editor?.editor_profiles?.photo_price ?? null,
    rating: ratings.get(r.editor_id) ?? null,
    imageUrl: r.image_url,
    demo: isDemoEdit(r.image_url),
  }));
}

// 디테일 확대 위치와 배율. 원본마다 보정 차이가 잘 보이는 곳(신부의 등·어깨 피부, 머리카락, 드레스)이 달라 원본별로 정한다.
// x, y는 확대할 곳의 가로·세로 위치(%). 확대해도 이 점은 제자리에 있다.
// 보정본은 원본과 같은 비율로 올리므로, 같은 값을 쓰면 모든 보정본이 같은 곳을 같은 배율로 보여준다 (CMP-04)
export const DETAIL_FOCUS: Record<ShootType, { x: number; y: number; scale: number }> = {
  ceremony: { x: 30, y: 48, scale: 2.2 }, // 신부의 등과 베일
  outdoor: { x: 36, y: 38, scale: 2.6 }, // 머리카락과 드레스 등선 (전신이라 더 크게)
  iphone: { x: 32, y: 14, scale: 2.6 }, // 어깨와 등 피부
  studio: { x: 30, y: 42, scale: 2 }, // 등 피부와 머리 장식
};
