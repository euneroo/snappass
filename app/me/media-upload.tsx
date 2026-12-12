"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { aspectOf, shrinkImage } from "@/lib/shrink-image";
import { createClient } from "@/lib/supabase/client";
import { deleteSampleEdit, removeAvatar, saveAvatar, saveSampleEdit } from "./media-actions";

const fileName = (prefix: string) => `${prefix}-${Date.now()}.jpg`;
const btn =
  "inline-flex min-h-10 cursor-pointer items-center rounded-md border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:cursor-default disabled:opacity-60";

// 프로필 사진 올리기 (PRF-04). 정사각형에 가깝게 보여주므로 긴 변 512px로 줄인다
export function AvatarUploader({ userId, name, url }: { userId: string; name: string; url: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [busy, startBusy] = useTransition();
  const router = useRouter();

  function pick(file: File | undefined) {
    if (!file) return;
    startBusy(async () => {
      setMsg({});
      try {
        const blob = await shrinkImage(file, 512, 0.88);
        const path = `${userId}/${fileName("avatar")}`;
        const { error } = await createClient().storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw new Error("사진을 올리지 못했어요. 잠시 후 다시 해 주세요.");
        const r = await saveAvatar(path);
        if (r.error) throw new Error(r.error);
        setMsg({ ok: "프로필 사진을 바꿨어요." });
        router.refresh();
      } catch (e) {
        setMsg({ error: e instanceof Error ? e.message : "사진을 올리지 못했어요." });
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar url={url} name={name || "나"} size="lg" />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <label className={btn} aria-disabled={busy}>
            {busy ? "올리는 중…" : url ? "사진 바꾸기" : "사진 올리기"}
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </label>
          {url && (
            <button
              type="button"
              className={btn}
              disabled={busy}
              onClick={() =>
                startBusy(async () => {
                  const r = await removeAvatar();
                  setMsg(r.error ? { error: r.error } : { ok: "프로필 사진을 지웠어요." });
                  router.refresh();
                })
              }
            >
              지우기
            </button>
          )}
        </div>
        <p aria-live="polite" className="text-sm">
          {msg.error ? <span className="text-red-700">{msg.error}</span> : <span className="text-zinc-500">{msg.ok ?? "JPG, PNG, WEBP · 공개 프로필에 보여요"}</span>}
        </p>
      </div>
    </div>
  );
}

export type SampleSlot = {
  id: string;
  label: string;
  previewUrl: string;
  originalUrl: string;
  myEditUrl: string | null;
};

// 표준 원본 보정본 올리기 (CMP-02). 원본과 같은 비율이어야 비교 화면에서 위치가 맞는다
export function SampleEditsManager({ userId, slots }: { userId: string; slots: SampleSlot[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {slots.map((s) => (
        <SampleSlotCard key={s.id} userId={userId} slot={s} />
      ))}
    </ul>
  );
}

function SampleSlotCard({ userId, slot }: { userId: string; slot: SampleSlot }) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [busy, startBusy] = useTransition();
  const router = useRouter();

  function pick(file: File | undefined) {
    if (!file) return;
    startBusy(async () => {
      setMsg({});
      try {
        const blob = await shrinkImage(file, 2000, 0.9);
        const [mine, original] = await Promise.all([aspectOf(blob), loadAspect(slot.previewUrl)]);
        if (original && Math.abs(mine - original) / original > 0.02) {
          throw new Error("원본과 사진 비율이 달라요. 자르지 말고 원본 크기 그대로 보정해서 올려 주세요.");
        }
        const path = `${userId}/${fileName(slot.id.slice(0, 8))}`;
        const { error } = await createClient().storage.from("sample-edits").upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw new Error("사진을 올리지 못했어요. 잠시 후 다시 해 주세요.");
        const r = await saveSampleEdit(slot.id, path);
        if (r.error) throw new Error(r.error);
        setMsg({ ok: slot.myEditUrl ? "보정본을 바꿨어요." : "보정본을 올렸어요. 보정 비교에 보여요." });
        router.refresh();
      } catch (e) {
        setMsg({ error: e instanceof Error ? e.message : "사진을 올리지 못했어요." });
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  }

  return (
    <li className="flex flex-col gap-3 rounded-md border border-zinc-200 bg-white p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-semibold">{slot.label}</h3>
        <a href={slot.originalUrl} download className="text-sm text-brand underline underline-offset-4">
          원본 내려받기
        </a>
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-[3px] bg-lighttable p-2">
        <Thumb url={slot.previewUrl} label="원본" />
        {slot.myEditUrl ? <Thumb url={slot.myEditUrl} label="내 보정본" /> : (
          <div className="flex aspect-[4/5] items-center justify-center rounded-[3px] border border-dashed border-white/30 text-xs text-white/70">
            아직 없음
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className={btn} aria-disabled={busy}>
          {busy ? "올리는 중…" : slot.myEditUrl ? "보정본 바꾸기" : "보정본 올리기"}
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={busy}
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </label>
        {slot.myEditUrl && (
          <button
            type="button"
            className={btn}
            disabled={busy}
            onClick={() => {
              if (!confirm("이 보정본을 지울까요? 보정 비교에서도 사라져요.")) return;
              startBusy(async () => {
                const r = await deleteSampleEdit(slot.id);
                setMsg(r.error ? { error: r.error } : { ok: "보정본을 지웠어요." });
                router.refresh();
              });
            }}
          >
            지우기
          </button>
        )}
      </div>
      <p aria-live="polite" className="text-sm">
        {msg.error ? <span className="text-red-700">{msg.error}</span> : msg.ok ? <span className="text-zinc-600">{msg.ok}</span> : null}
      </p>
    </li>
  );
}

function Thumb({ url, label }: { url: string; label: string }) {
  return (
    <figure className="m-0 flex flex-col gap-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={label} className="aspect-[4/5] w-full rounded-[3px] object-cover" loading="lazy" />
      <figcaption className="text-xs text-white/80">{label}</figcaption>
    </figure>
  );
}

async function loadAspect(url: string): Promise<number | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await aspectOf(await res.blob());
  } catch {
    return null;
  }
}
