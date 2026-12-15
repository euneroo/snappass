import { SAMPLE_EDITS, SHOOT_TYPES, won } from "./sample";

// 홈 첫 화면의 보정 비교 미리보기. 실제 비교 화면(/editors)과 같은 회색 작업면을 쓴다.
// 사진 자리는 표준 원본과 시연용 보정본이 준비되면 이미지로 바꾼다 (CMP-01, CMP-06).
export function LighttablePreview() {
  return (
    <figure className="m-0 rounded-md bg-lighttable p-4 text-white sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <ul className="flex gap-4" aria-label="촬영 종류">
          {SHOOT_TYPES.map((s, i) => (
            <li
              key={s.value}
              className={i === 0 ? "border-b-2 border-white pb-1 font-semibold" : "pb-1"}
            >
              {s.label.replace(" 스냅", "").replace(" 촬영", "")}
            </li>
          ))}
        </ul>
        <span>
          <span className="font-semibold underline underline-offset-4">전체</span> · 디테일 확대
        </span>
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {SAMPLE_EDITS.map((e, i) => (
          <li key={e.studio} className={i === 2 ? "hidden flex-col gap-2 sm:flex" : "flex flex-col gap-2"}>
            <div
              className="flex aspect-[4/5] items-end rounded-[3px] p-2"
              style={{ backgroundColor: e.tone }}
              role="img"
              aria-label={`${e.studio}의 보정본 자리`}
            >
              <span className="text-[0.7rem] text-white">보정본</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">{e.studio}</span>
              <span className="hidden text-xs sm:block">{e.tags}</span>
              <span className="text-xs text-white tabular-nums">장당 {won(e.price)}부터</span>
            </div>
          </li>
        ))}
      </ul>

      <figcaption className="mt-4 text-xs">
        같은 표준 원본(본식 실내)을 편집자마다 보정한 결과 · 시연용 예시
      </figcaption>
    </figure>
  );
}
