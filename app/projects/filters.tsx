"use client";

import Form from "next/form";
import Link from "next/link";
import { useRef, useState } from "react";
import { SHOOT_TYPE_OPTIONS, WORK_TYPE_OPTIONS } from "@/lib/labels";
import type { ListQuery } from "@/lib/projects";

const STATUS_OPTIONS = [
  { value: "upcoming", label: "모집 예정" },
  { value: "recruiting", label: "모집 중" },
  { value: "closed", label: "모집 마감" },
] as const;

const SORT_OPTIONS = [
  { value: "latest", label: "최신순" },
  { value: "deadline", label: "마감임박순" },
  { value: "budget", label: "총단가 높은순" },
] as const;

const inline = "h-11 rounded-md border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const box = "h-10 w-full rounded-md border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

// 검색·필터·정렬 (화면 설계 3장, SRCH-02~06). 주소(GET)로 보내므로 새로고침·공유해도 조건이 남는다.
// 쪽 번호는 넣지 않아서 조건을 바꾸면 1쪽으로 돌아간다.
export function ListControls({ query, activeCount }: { query: ListQuery; activeCount: number }) {
  const formRef = useRef<HTMLFormElement>(null);
  const submit = () => formRef.current?.requestSubmit();
  const [open, setOpen] = useState(false);

  return (
    <Form ref={formRef} action="/projects" className="contents">
      <div className="flex flex-wrap gap-2 lg:col-span-2">
        <label className="sr-only" htmlFor="q">검색어</label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={query.q}
          placeholder="예: 본식 인물보정, 야외 색감"
          className={`${inline} min-w-0 flex-1 basis-60 text-base md:text-sm`}
        />
        <label className="sr-only" htmlFor="sort">정렬</label>
        <select id="sort" name="sort" defaultValue={query.sort} onChange={submit} className={inline}>
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <button type="submit" className="h-11 rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800">
          검색
        </button>
      </div>

      <div className="rounded-md border border-zinc-200 bg-white lg:self-start lg:border-0 lg:bg-transparent">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-h-11 w-full items-center justify-between px-4 text-sm font-semibold lg:hidden"
        >
          필터{activeCount > 0 ? ` (${activeCount})` : ""}
          <span className="font-normal text-zinc-500">{open ? "접기" : "펼치기"}</span>
        </button>
        <div className={`${open ? "flex" : "hidden"} flex-col gap-6 px-4 pb-5 lg:flex lg:px-0`}>
          <CheckGroup legend="촬영 종류" name="shoot" options={SHOOT_TYPE_OPTIONS} picked={query.shoot} onChange={submit} />
          <CheckGroup legend="맡길 작업" name="work" options={WORK_TYPE_OPTIONS} picked={query.work} onChange={submit} />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">예산 (원)</legend>
            <div className="flex items-center gap-2">
              <input name="min" inputMode="numeric" aria-label="최소 예산" placeholder="최소" defaultValue={query.min ?? ""} className={box} />
              <span className="text-zinc-400">~</span>
              <input name="max" inputMode="numeric" aria-label="최대 예산" placeholder="최대" defaultValue={query.max ?? ""} className={box} />
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">마감일</legend>
            <div className="flex flex-col gap-2">
              <input name="from" type="date" aria-label="마감일 시작" defaultValue={query.from} className={box} />
              <input name="to" type="date" aria-label="마감일 끝" defaultValue={query.to} className={box} />
            </div>
          </fieldset>
          <CheckGroup legend="모집 상태" name="status" options={STATUS_OPTIONS} picked={query.status} onChange={submit} />
          <div className="flex items-center gap-3">
            <button type="submit" className="h-10 rounded-md border border-zinc-300 bg-white px-4 text-sm font-semibold hover:border-zinc-900">
              적용
            </button>
            {activeCount > 0 && (
              <Link href="/projects" className="text-sm text-zinc-600 underline underline-offset-4 hover:text-zinc-900">
                초기화
              </Link>
            )}
          </div>
        </div>
      </div>
    </Form>
  );
}

function CheckGroup({
  legend,
  name,
  options,
  picked,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { value: string; label: string }[];
  picked: readonly string[];
  onChange: () => void;
}) {
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-zinc-800">
          <input
            type="checkbox"
            name={name}
            value={o.value}
            defaultChecked={picked.includes(o.value)}
            onChange={onChange}
            className="size-4 accent-[var(--brand)]"
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
