import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { getViewer, requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/login/actions";
import { labelOf, SHOOT_TYPE_OPTIONS } from "@/lib/labels";
import { getSamplePhotos } from "@/lib/samples";
import { AvatarUploader, SampleEditsManager, type SampleSlot } from "./media-upload";
import { ProfileForm, type ProfileValues } from "./profile-form";

export const metadata: Metadata = { title: "내 프로필 · 스냅패스" };

// 내 프로필 (IA /me, PRF-01~04). 편집자는 표준 원본 보정본도 여기서 올린다 (CMP-02)
export default async function MePage(props: PageProps<"/me">) {
  const params = await props.searchParams;
  const me = await requireMe("/me");
  const { viewer, unread } = await getViewer();
  const supabase = await createClient();

  let values: ProfileValues;
  if (me.role === "client") {
    const { data } = await supabase.from("client_profiles").select("*").eq("user_id", me.id).maybeSingle();
    values = {
      role: "client",
      name: me.name,
      bio: me.bio ?? "",
      studio_name: data?.studio_name ?? me.name,
      main_shoot_type: data?.main_shoot_type ?? "",
      website: data?.website ?? "",
      business_type: data?.business_type ?? "none",
    };
  } else {
    const { data } = await supabase.from("editor_profiles").select("*").eq("user_id", me.id).maybeSingle();
    values = {
      role: "editor",
      name: me.name,
      bio: me.bio ?? "",
      is_available: data?.is_available ?? true,
      main_shoot_type: data?.main_shoot_type ?? "",
      work_types: data?.work_types ?? [],
      style_tags: data?.style_tags ?? [],
      career_years: data?.career_years ?? 0,
      photo_price: data?.photo_price ?? null,
      reel_price: data?.reel_price ?? null,
      portfolio_url: data?.portfolio_url ?? "",
      business_type: data?.business_type ?? "none",
    };
  }

  let slots: SampleSlot[] = [];
  if (me.role === "editor") {
    const [photos, { data: mine }] = await Promise.all([
      getSamplePhotos(),
      supabase.from("sample_edits").select("sample_photo_id, image_url").eq("editor_id", me.id),
    ]);
    slots = photos.map((p) => ({
      id: p.id,
      label: labelOf(SHOOT_TYPE_OPTIONS, p.shoot_type),
      previewUrl: p.preview_url,
      originalUrl: p.original_url,
      myEditUrl: mine?.find((m) => m.sample_photo_id === p.id)?.image_url ?? null,
    }));
  }

  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#f7f7f6] text-zinc-950">
      <SiteHeader viewer={viewer} unread={unread} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 md:px-8 md:py-14">
        {params.welcome === "1" && (
          <p className="mb-8 rounded-md border border-brand/30 bg-brand/5 px-4 py-3 text-[0.95rem] leading-relaxed text-zinc-800">
            가입을 마쳤어요.{" "}
            {me.role === "client"
              ? "상호와 사업자 유형을 적어 두면 계약서에 그대로 들어가요."
              : "할 수 있는 작업과 주 촬영 종류를 고르면 맞는 프로젝트를 추천해 드려요."}
          </p>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-brand">{me.role === "client" ? "작가" : "편집자"}</p>
            <h1 className="mt-1 text-[1.625rem] leading-[1.3] font-medium sm:text-[2rem]">내 프로필</h1>
            {me.email && <p className="mt-1 text-sm text-zinc-500">{me.email} · 나에게만 보여요</p>}
          </div>
          <div className="flex items-center gap-1">
          <Link href="/me/payments" className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900">
            {me.role === "client" ? "결제 내역" : "정산 내역"}
          </Link>
          <form action={signOut}>
            <button type="submit" className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900">
              로그아웃
            </button>
          </form>
          </div>
        </div>

        <section className="mt-8 flex flex-col gap-4 border-t border-zinc-200 pt-6">
          <h2 className="text-base font-semibold">프로필 사진</h2>
          <AvatarUploader userId={me.id} name={me.name} url={me.avatarUrl} />
        </section>

        {me.role === "editor" && (
          <section id="samples" className="mt-10 flex flex-col gap-4 border-t border-zinc-200 pt-6">
            <div>
              <h2 className="text-base font-semibold">표준 원본 보정본</h2>
              <p className="mt-1 text-sm leading-relaxed text-zinc-600">
                원본을 내려받아 평소처럼 보정하고 올려 주세요. 올린 보정본은 <strong className="font-semibold text-zinc-800">보정 비교에 공개돼요</strong>.
                자신 있는 촬영 종류만 올려도 돼요. 자르지 말고 원본 비율 그대로 올려야 다른 편집자와 같은 위치로 비교돼요.
              </p>
            </div>
            <SampleEditsManager userId={me.id} slots={slots} />
          </section>
        )}

        <ProfileForm values={values} />
      </main>
    </div>
  );
}
