"use client";

import { startTransition, useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BUSINESS_TYPE_OPTIONS, SHOOT_TYPE_OPTIONS, STYLE_TAG_PRESETS, WORK_TYPE_OPTIONS } from "@/lib/labels";
import { saveProfile } from "./actions";

export type ProfileValues =
  | {
      role: "client";
      name: string;
      bio: string;
      studio_name: string;
      main_shoot_type: string;
      website: string;
      business_type: string;
    }
  | {
      role: "editor";
      name: string;
      bio: string;
      is_available: boolean;
      main_shoot_type: string;
      work_types: string[];
      style_tags: string[];
      career_years: number;
      photo_price: number | null;
      reel_price: number | null;
      portfolio_url: string;
      business_type: string;
    };

const fieldClass = "h-11 bg-white";
const selectClass =
  "h-11 w-full rounded-lg border border-input bg-white px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

export function ProfileForm({ values }: { values: ProfileValues }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);

  return (
    <form
      // action 속성 대신 직접 보내야 오류가 났을 때 입력한 값이 지워지지 않는다
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => action(formData));
      }}
      className="mt-8 flex flex-col gap-10"
      noValidate
    >
      <Section title="기본 정보" note="공개 프로필에 보여요.">
        <Field id="name" label="이름 또는 활동명">
          <Input id="name" name="name" defaultValue={values.name} className={fieldClass} required maxLength={40} />
        </Field>
        <Field id="bio" label="소개" hint="1000자까지">
          <textarea
            id="bio"
            name="bio"
            defaultValue={values.bio}
            rows={4}
            maxLength={1000}
            className="w-full rounded-lg border border-input bg-white px-2.5 py-2 text-base leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          />
        </Field>
      </Section>

      {values.role === "client" ? (
        <Section title="작가 정보" note="계약서에 들어가는 정보예요.">
          <Field id="studio_name" label="상호 또는 활동명">
            <Input id="studio_name" name="studio_name" defaultValue={values.studio_name} className={fieldClass} maxLength={40} />
          </Field>
          <Field id="main_shoot_type" label="주 촬영 종류">
            <ShootTypeSelect defaultValue={values.main_shoot_type} />
          </Field>
          <Field id="website" label="웹사이트" hint="선택">
            <Input id="website" name="website" type="url" placeholder="https://" defaultValue={values.website} className={fieldClass} />
          </Field>
          <BusinessTypeField defaultValue={values.business_type} />
        </Section>
      ) : (
        <>
          <Section title="작업 상태">
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" name="is_available" defaultChecked={values.is_available} className="size-5 accent-[var(--brand)]" />
              <span className="text-[0.95rem]">
                <strong className="font-semibold">작업 가능</strong>
                <span className="text-zinc-600"> · 끄면 새 프로젝트에 지원할 수 없어요</span>
              </span>
            </label>
          </Section>

          <Section title="할 수 있는 일" note="추천 프로젝트를 고르는 기준이에요.">
            <Field id="main_shoot_type" label="주 촬영 종류">
              <ShootTypeSelect defaultValue={values.main_shoot_type} />
            </Field>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">할 수 있는 작업</legend>
              <div className="flex flex-wrap gap-2">
                {WORK_TYPE_OPTIONS.map((o) => (
                  <Chip key={o.value} name="work_types" value={o.value} label={o.label} defaultChecked={values.work_types.includes(o.value)} />
                ))}
              </div>
            </fieldset>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">보정 스타일</legend>
              <div className="flex flex-wrap gap-2">
                {STYLE_TAG_PRESETS.map((t) => (
                  <Chip key={t} name="style_tags" value={t} label={t} defaultChecked={values.style_tags.includes(t)} />
                ))}
              </div>
              <Input
                name="style_tags_extra"
                aria-label="보정 스타일 직접 적기"
                placeholder="직접 적기 (쉼표로 구분)"
                defaultValue={values.style_tags.filter((t) => !(STYLE_TAG_PRESETS as readonly string[]).includes(t)).join(", ")}
                className={`${fieldClass} mt-1`}
              />
            </fieldset>
          </Section>

          <Section title="경력과 단가" note="지원자 카드에 보여요. 실제 금액은 지원할 때 정해요.">
            <div className="grid gap-5 sm:grid-cols-3">
              <Field id="career_years" label="경력 (년)">
                <Input id="career_years" name="career_years" inputMode="numeric" defaultValue={values.career_years} className={fieldClass} />
              </Field>
              <Field id="photo_price" label="장당 기본 단가 (원)">
                <Input id="photo_price" name="photo_price" inputMode="numeric" defaultValue={values.photo_price ?? ""} className={fieldClass} />
              </Field>
              <Field id="reel_price" label="편당 기본 단가 (원)">
                <Input id="reel_price" name="reel_price" inputMode="numeric" defaultValue={values.reel_price ?? ""} className={fieldClass} />
              </Field>
            </div>
            <Field id="portfolio_url" label="포트폴리오 링크" hint="선택">
              <Input id="portfolio_url" name="portfolio_url" type="url" placeholder="https://" defaultValue={values.portfolio_url} className={fieldClass} />
            </Field>
            <BusinessTypeField defaultValue={values.business_type} />
          </Section>
        </>
      )}

      <div className="sticky bottom-0 -mx-5 flex items-center gap-4 border-t border-zinc-200 bg-[#f7f7f6]/95 px-5 py-4 backdrop-blur md:mx-0 md:px-0">
        <button
          type="submit"
          disabled={pending}
          className="h-12 rounded-md bg-primary px-6 text-[0.95rem] font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {pending ? "저장하는 중…" : "저장하기"}
        </button>
        <p aria-live="polite" className="text-sm">
          {state?.error && <span className="text-red-700">{state.error}</span>}
          {state?.ok && !pending && <span className="text-zinc-600">저장했어요.</span>}
        </p>
      </div>
    </form>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-5 border-t border-zinc-200 pt-6">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {note && <p className="mt-1 text-sm text-zinc-500">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {label}
        {hint && <span className="font-normal text-zinc-500">{hint}</span>}
      </Label>
      {children}
    </div>
  );
}

function ShootTypeSelect({ defaultValue }: { defaultValue: string }) {
  return (
    <select id="main_shoot_type" name="main_shoot_type" defaultValue={defaultValue} className={selectClass}>
      <option value="">고르지 않음</option>
      {SHOOT_TYPE_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function BusinessTypeField({ defaultValue }: { defaultValue: string }) {
  return (
    <Field id="business_type" label="사업자 유형">
      <select id="business_type" name="business_type" defaultValue={defaultValue} className={selectClass}>
        {BUSINESS_TYPE_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <p className="text-xs leading-relaxed text-zinc-500">
        계약서에 들어가고 세금 안내 문구를 고르는 데 써요. 안내용이며 실제 신고 의무는 세무사에게 확인하세요.
      </p>
    </Field>
  );
}

function Chip({ name, value, label, defaultChecked }: { name: string; value: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="cursor-pointer">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="inline-flex min-h-10 items-center rounded-full border border-zinc-300 bg-white px-4 text-sm text-zinc-700 peer-checked:border-zinc-900 peer-checked:bg-zinc-900 peer-checked:text-white peer-focus-visible:ring-3 peer-focus-visible:ring-brand/40">
        {label}
      </span>
    </label>
  );
}
