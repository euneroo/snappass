import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { PageShell } from "@/components/page-shell";
import { OutlineBadge } from "@/components/project-bits";
import { monthDay } from "@/lib/dates";
import { labelOf, SHOOT_TYPE_OPTIONS, WORK_TYPE_OPTIONS } from "@/lib/labels";
import { isDemoEdit } from "@/lib/samples";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Profile = {
  id: string;
  role: "client" | "editor" | null;
  name: string;
  avatar_url: string | null;
  bio: string | null;
  client_profiles: { studio_name: string; main_shoot_type: string | null; website: string | null } | null;
  editor_profiles: {
    is_available: boolean;
    main_shoot_type: string | null;
    work_types: string[];
    style_tags: string[] | null;
    career_years: number;
    photo_price: number | null;
    reel_price: number | null;
    portfolio_url: string | null;
    business_type: string;
  } | null;
};

async function load(id: string) {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, role, name, avatar_url, bio, client_profiles(studio_name, main_shoot_type, website), editor_profiles(is_available, main_shoot_type, work_types, style_tags, career_years, photo_price, reel_price, portfolio_url, business_type)",
    )
    .eq("id", id)
    .maybeSingle();
  return data as unknown as Profile | null;
}

export async function generateMetadata(props: PageProps<"/users/[id]">): Promise<Metadata> {
  const p = await load((await props.params).id);
  return { title: p ? `${p.name} · 스냅패스` : "프로필 · 스냅패스" };
}

// 공개 프로필 (IA /users/[id], PRF-06, REV-04). 로그인 없이 본다. 이메일은 보이지 않는다.
export default async function UserPage(props: PageProps<"/users/[id]">) {
  const { id } = await props.params;
  const p = await load(id);
  if (!p || !p.role) notFound();

  const [supabase, me] = await Promise.all([createClient(), getMe()]);
  const { data: reviewData } = await supabase
    .from("reviews")
    .select("id, rating, content, tags, created_at, reviewer:profiles!reviews_reviewer_id_fkey(id, name)")
    .eq("reviewee_id", id)
    .order("created_at", { ascending: false });
  const reviews = (reviewData ?? []) as unknown as {
    id: string;
    rating: number;
    content: string;
    tags: string[] | null;
    created_at: string;
    reviewer: { id: string; name: string } | null;
  }[];
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : null;

  const { data: editData } =
    p.role === "editor"
      ? await supabase
          .from("sample_edits")
          .select("image_url, sample:sample_photos(shoot_type, sort_order)")
          .eq("editor_id", id)
      : { data: [] };
  const edits = ((editData ?? []) as unknown as { image_url: string; sample: { shoot_type: string; sort_order: number } | null }[]).sort(
    (a, b) => (a.sample?.sort_order ?? 0) - (b.sample?.sort_order ?? 0),
  );

  const ep = p.editor_profiles;
  const cp = p.client_profiles;

  return (
    <PageShell width="narrow">
      {/* 머리: 사진 | 이름과 숫자 줄 (보정본, 리뷰, 평점) */}
      <div className="flex items-center gap-5 sm:gap-8">
        <Avatar url={p.avatar_url} name={p.name} size="lg" />
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-[1.625rem] leading-[1.3] font-medium sm:text-[2rem]">{p.role === "client" && cp ? cp.studio_name : p.name}</h1>
            <span className="text-sm text-zinc-600">{p.role === "client" ? "작가" : "편집자"}</span>
            {ep && !ep.is_available && <OutlineBadge>작업 쉬는 중</OutlineBadge>}
          </div>
          <dl className="flex gap-6 text-sm tabular-nums">
            {p.role === "editor" && (
              <div className="flex flex-col-reverse">
                <dt className="text-zinc-600">보정본</dt>
                <dd className="text-[1.25rem] leading-snug font-semibold">{edits.length}</dd>
              </div>
            )}
            <div className="flex flex-col-reverse">
              <dt className="text-zinc-600">리뷰</dt>
              <dd className="text-[1.25rem] leading-snug font-semibold">{reviews.length}</dd>
            </div>
            <div className="flex flex-col-reverse">
              <dt className="text-zinc-600">평점</dt>
              <dd className="text-[1.25rem] leading-snug font-semibold">{avg != null ? `★ ${avg.toFixed(1)}` : "–"}</dd>
            </div>
          </dl>
        </div>
      </div>

      {p.bio && <p className="mt-6 max-w-prose text-[0.95rem] leading-relaxed whitespace-pre-line text-zinc-800">{p.bio}</p>}

      {p.role === "editor" && <NextStep me={me} profileId={p.id} available={ep?.is_available ?? true} />}

      {p.role === "editor" && (
        <section className="mt-10" aria-labelledby="edits-h">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="edits-h" className="text-[1.25rem] leading-snug font-semibold">표준 원본 보정본</h2>
            <Link href="/editors" className="text-sm text-zinc-700 underline underline-offset-4 hover:text-ink">
              다른 편집자와 비교하기
            </Link>
          </div>
          {edits.length === 0 ? (
            <p className="mt-4 border-y border-zinc-200 py-8 text-[0.95rem] text-zinc-600">아직 올린 보정본이 없어요.</p>
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-1 rounded-md bg-lighttable p-1 sm:grid-cols-4">
              {edits.map((e) => (
                <li key={e.image_url}>
                  <Link
                    href={`/editors?type=${e.sample?.shoot_type ?? ""}`}
                    className="group relative block aspect-[4/5] overflow-hidden rounded-[3px] bg-white/10 text-white"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={e.image_url}
                      alt={`${labelOf(SHOOT_TYPE_OPTIONS, e.sample?.shoot_type ?? "")} 보정본`}
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none"
                      loading="lazy"
                    />
                    {isDemoEdit(e.image_url) && (
                      <span className="absolute top-2 left-2 rounded-[3px] bg-black/60 px-1.5 py-0.5 text-[0.7rem]">시연용 예시</span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 bg-black/55 px-2.5 py-1.5 text-sm">
                      {labelOf(SHOOT_TYPE_OPTIONS, e.sample?.shoot_type ?? "")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <h2 className="sr-only">정보</h2>
      <dl className="mt-10 grid grid-cols-[7rem_1fr] gap-x-4 gap-y-2.5 border-t border-zinc-200 pt-6 text-[0.95rem]">
        {ep && (
          <>
            <dt className="text-zinc-500">할 수 있는 작업</dt>
            <dd>{ep.work_types.map((w) => labelOf(WORK_TYPE_OPTIONS, w)).join(", ") || "미입력"}</dd>
            <dt className="text-zinc-500">주 촬영 종류</dt>
            <dd>{ep.main_shoot_type ? labelOf(SHOOT_TYPE_OPTIONS, ep.main_shoot_type) : "미입력"}</dd>
            <dt className="text-zinc-500">보정 스타일</dt>
            <dd>{ep.style_tags?.length ? ep.style_tags.join(", ") : "미입력"}</dd>
            <dt className="text-zinc-500">경력</dt>
            <dd>{ep.career_years}년</dd>
            <dt className="text-zinc-500">기본 단가</dt>
            <dd className="tabular-nums">
              {ep.photo_price ? `사진 장당 ${ep.photo_price.toLocaleString("ko-KR")}원` : "사진 단가 미입력"}
              {ep.reel_price ? `, 릴스 편당 ${ep.reel_price.toLocaleString("ko-KR")}원` : ""}
            </dd>
            {ep.portfolio_url && (
              <>
                <dt className="text-zinc-500">포트폴리오</dt>
                <dd>
                  <a href={ep.portfolio_url} target="_blank" rel="noopener noreferrer" className="break-all text-brand underline underline-offset-4">
                    {ep.portfolio_url}
                  </a>
                </dd>
              </>
            )}
          </>
        )}
        {cp && (
          <>
            <dt className="text-zinc-500">이름</dt>
            <dd>{p.name}</dd>
            <dt className="text-zinc-500">주 촬영 종류</dt>
            <dd>{cp.main_shoot_type ? labelOf(SHOOT_TYPE_OPTIONS, cp.main_shoot_type) : "미입력"}</dd>
            {cp.website && (
              <>
                <dt className="text-zinc-500">웹사이트</dt>
                <dd>
                  <a href={cp.website} target="_blank" rel="noopener noreferrer" className="break-all text-brand underline underline-offset-4">
                    {cp.website}
                  </a>
                </dd>
              </>
            )}
          </>
        )}
      </dl>

      <section className="mt-10">
        <h2 className="text-[1.25rem] leading-snug font-semibold">받은 리뷰 {reviews.length}개</h2>
        {reviews.length === 0 ? (
          <p className="mt-4 border-y border-zinc-200 py-8 text-[0.95rem] text-zinc-600">아직 받은 리뷰가 없어요. 거래가 끝나면 서로 리뷰를 남겨요.</p>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-200 border-y border-zinc-200">
            {reviews.map((r) => (
              <li key={r.id} className="py-5">
                <p className="text-sm text-zinc-600 tabular-nums">
                  <span className="font-semibold text-zinc-900" aria-label={`별점 ${r.rating}점`}>
                    {"★".repeat(r.rating)}
                    <span className="text-zinc-300">{"★".repeat(5 - r.rating)}</span>
                  </span>
                  <span className="ml-2 font-medium text-zinc-800">
                    {r.reviewer ? <Link href={`/users/${r.reviewer.id}`} className="hover:underline">{r.reviewer.name}</Link> : "탈퇴한 사용자"}
                  </span>
                  <span className="ml-2">{monthDay(r.created_at)}</span>
                </p>
                {r.tags && r.tags.length > 0 && (
                  <p className="mt-2 flex flex-wrap gap-1.5">
                    {r.tags.map((t) => (
                      <OutlineBadge key={t}>{t}</OutlineBadge>
                    ))}
                  </p>
                )}
                <p className="mt-2 text-[0.95rem] leading-relaxed whitespace-pre-line text-zinc-800">{r.content}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageShell>
  );
}

// 편집자 프로필을 본 다음 할 일 (막다른 길 없애기). 작가에게 직접 의뢰하는 기능은 없으므로
// 프로젝트를 올려 지원을 받는 길로 잇는다 (PRD: 편집자가 지원하고 작가가 고른다)
function NextStep({ me, profileId, available }: { me: { id: string; role: string | null } | null; profileId: string; available: boolean }) {
  if (me?.id === profileId) {
    return (
      <p className="mt-6 text-sm text-zinc-600">
        다른 사람에게 보이는 내 프로필이에요.{" "}
        <Link href="/me" className="font-semibold text-ink underline underline-offset-4">
          프로필 고치기
        </Link>
      </p>
    );
  }
  if (me?.role === "editor") return null;
  return (
    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[0.95rem] leading-relaxed text-zinc-800">
        {available
          ? "이 편집자에게 맡기려면 프로젝트를 올려 지원을 받아요."
          : "이 편집자는 지금 작업을 쉬고 있어요. 프로젝트를 올리면 다른 편집자들이 지원해요."}
      </p>
      <Link
        href={me ? "/projects/new" : "/login?next=/projects/new"}
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-md bg-brand px-5 text-[0.95rem] font-semibold text-brand-foreground hover:bg-brand/90"
      >
        프로젝트 등록하기
      </Link>
    </div>
  );
}
