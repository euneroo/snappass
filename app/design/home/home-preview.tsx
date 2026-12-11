"use client";

import { useState } from "react";
import { HomeView } from "@/components/home/home-view";
import { SAMPLE_PROJECTS, type Viewer } from "@/components/home/sample";
import { cn } from "@/lib/utils";

const VIEWERS: { id: Viewer; label: string }[] = [
  { id: "guest", label: "로그인 전" },
  { id: "client", label: "작가" },
  { id: "editor", label: "편집자" },
];

// 홈을 보는 사람에 따라 달라지는 부분(헤더 메뉴, 첫 화면 버튼, 프로젝트 묶음)을 바꿔 보는 미리보기.
export function HomePreview() {
  const [viewer, setViewer] = useState<Viewer>("guest");

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-zinc-900 px-4 py-2 text-sm text-white">
        <span className="mr-2 font-semibold">홈 미리보기</span>
        {VIEWERS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={viewer === v.id}
            onClick={() => setViewer(v.id)}
            className={cn(
              "min-h-9 rounded px-3",
              viewer === v.id ? "bg-white font-semibold text-zinc-900" : "text-white hover:bg-white/15",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>
      <HomeView viewer={viewer} unread={viewer === "guest" ? 0 : 2} projects={SAMPLE_PROJECTS} />
    </div>
  );
}
