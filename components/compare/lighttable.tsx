"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";

// 보정 비교 작업면 (CMP-03~06). /editors, 지원자 관리, 공개 프로필에서 같이 쓴다.
// 2026-12-17: 회색 작업면을 흰 바탕 + 옅은 테두리로 (사용자 요청). 글씨는 먹색·회색
// 모든 칸은 같은 비율(4:5)이고, 디테일 확대는 같은 기준점·배율을 모든 칸에 똑같이 적용한다.

export type LighttableTile = {
  editorId: string;
  name: string;
  tags: string[];
  photoPrice: number | null;
  rating: { avg: number; n: number } | null;
  imageUrl: string;
  demo: boolean;
};

type Focus = { x: number; y: number; scale: number };

export function Lighttable({
  original,
  tiles,
  focus,
  tabs,
  caption,
  emptyText = "아직 이 원본에 올린 보정본이 없어요.",
  showOriginal = true,
  dense = false,
}: {
  original: { url: string; title: string };
  tiles: LighttableTile[];
  focus: Focus;
  tabs?: React.ReactNode;
  caption?: React.ReactNode;
  emptyText?: string;
  showOriginal?: boolean;
  dense?: boolean; // 홈 첫 화면처럼 좁은 자리: 한 줄에 4칸까지
}) {
  const [face, setFace] = useState(false);

  return (
    <figure className="m-0 rounded-md border border-zinc-200 bg-lighttable p-4 text-ink sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <div>{tabs}</div>
        <div role="group" aria-label="보기 방식" className="flex rounded-md bg-zinc-100 p-0.5">
          {[
            { v: false, label: "전체" },
            { v: true, label: "디테일 확대" },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={face === o.v}
              onClick={() => setFace(o.v)}
              className={cn(
                "min-h-9 rounded-[5px] px-3 text-sm",
                face === o.v ? "bg-ink font-semibold text-white" : "text-zinc-600 hover:text-ink",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <ul className={cn("mt-4 grid grid-cols-2 gap-3", dense ? "sm:grid-cols-4" : "sm:grid-cols-3 lg:grid-cols-4")}>
        {showOriginal && (
          <li className="flex flex-col gap-2">
            <Photo url={original.url} alt={`${original.title} (보정 전)`} face={face} focus={focus} />
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">원본</span>
              <span className="text-xs text-zinc-600">보정하기 전</span>
            </div>
          </li>
        )}
        {tiles.map((t) => (
          <li key={t.editorId} className="flex flex-col gap-2">
            <div className="relative">
              <Photo url={t.imageUrl} alt={`${t.name}의 보정본`} face={face} focus={focus} />
              {t.demo && (
                <span className="absolute top-2 left-2 rounded-[3px] bg-black/60 px-1.5 py-0.5 text-[0.7rem] text-white">
                  시연용 예시
                </span>
              )}
            </div>
            <div className="flex flex-col gap-0.5">
              <Link href={`/users/${t.editorId}`} className="text-sm font-semibold hover:underline hover:underline-offset-4">
                {t.name}
              </Link>
              {t.tags.length > 0 && <span className="text-xs text-zinc-600">{t.tags.slice(0, 3).join(" · ")}</span>}
              {/* 좁은 칸(홈)에서는 가격과 별점 사이에서만 줄이 바뀐다 */}
              <span className="flex flex-wrap gap-x-1.5 text-xs text-zinc-700 tabular-nums">
                <span className="whitespace-nowrap">
                  {t.photoPrice ? `장당 ${t.photoPrice.toLocaleString("ko-KR")}원부터` : "단가 미입력"}
                </span>
                {t.rating && <span className="whitespace-nowrap">★ {t.rating.avg.toFixed(1)}</span>}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {tiles.length === 0 && <p className="mt-4 text-sm text-zinc-600">{emptyText}</p>}
      {caption && <figcaption className="mt-4 text-xs leading-relaxed text-zinc-600">{caption}</figcaption>}
    </figure>
  );
}

function Photo({ url, alt, face, focus }: { url: string; alt: string; face: boolean; focus: Focus }) {
  return (
    <div className="aspect-[4/5] overflow-hidden rounded-[3px] bg-zinc-100">
      {/* 비교 칸마다 같은 위치·배율로 확대해야 해서 next/image 대신 img와 CSS 변환을 쓴다 */}
      {/* 촬영 종류를 바꾸면 주소가 바뀐다. key로 새 img를 만들어 이전 사진이 남아 보이지 않게 한다 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={url}
        src={url}
        alt={alt}
        loading="lazy"
        className="size-full object-cover transition-transform duration-300"
        style={{
          transformOrigin: `${focus.x}% ${focus.y}%`,
          transform: face ? `scale(${focus.scale})` : "none",
        }}
      />
    </div>
  );
}
