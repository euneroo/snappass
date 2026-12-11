"use client";

import { Bookmark } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toggleBookmark } from "../actions";

// 북마크 (IA 상세·내 북마크). 누르면 바로 바뀌고 서버에 저장한다
export function BookmarkButton({ projectId, on }: { projectId: string; on: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(on);
  const [, startTransition] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={optimistic}
      onClick={() =>
        startTransition(async () => {
          setOptimistic(!optimistic);
          await toggleBookmark(projectId, !optimistic);
        })
      }
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border border-zinc-300 text-sm font-medium hover:border-zinc-900"
    >
      <Bookmark className="size-4" fill={optimistic ? "currentColor" : "none"} aria-hidden />
      {optimistic ? "북마크함" : "북마크"}
    </button>
  );
}
