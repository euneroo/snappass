"use client";

import { useActionState } from "react";
import { chooseRole } from "./actions";

const ROLES = [
  {
    value: "client",
    title: "작가",
    lines: ["보정을 맡길 프로젝트를 올려요", "편집자들의 보정본을 비교하고 골라요", "계약하고 결제한 뒤 결과물을 받아요"],
  },
  {
    value: "editor",
    title: "편집자",
    lines: ["표준 원본을 보정해 실력을 보여 줘요", "마음에 드는 프로젝트에 지원해요", "납품하고 승인되면 정산받아요"],
  },
] as const;

export function RoleForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(chooseRole, undefined);

  return (
    <form action={action} className="mt-8">
      <input type="hidden" name="next" value={next} />
      <div className="grid gap-3 sm:grid-cols-2">
        {ROLES.map((r) => (
          <button
            key={r.value}
            type="submit"
            name="role"
            value={r.value}
            disabled={pending}
            onClick={(e) => {
              if (!window.confirm(`${r.title}로 정할까요? 나중에 바꿀 수 없어요.`)) e.preventDefault();
            }}
            className="group flex flex-col items-start gap-4 rounded-lg border border-zinc-300 bg-white p-5 text-left hover:border-zinc-900 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/30 focus-visible:outline-none disabled:opacity-60"
          >
            <span className="text-lg font-bold">{r.title}로 시작하기</span>
            <ul className="flex flex-col gap-1.5 text-sm leading-relaxed text-zinc-600">
              {r.lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <span className="mt-auto text-sm font-semibold text-brand group-hover:underline">이 역할로 정하기 →</span>
          </button>
        ))}
      </div>
      {pending && <p className="mt-4 text-sm text-zinc-600">저장하는 중…</p>}
      {state?.error && (
        <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {state.error}
        </p>
      )}
    </form>
  );
}
