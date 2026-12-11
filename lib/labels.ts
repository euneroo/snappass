// DB 열거형 값과 화면 이름 (ERD.dbml v0.6 열거형). 화면에 보이는 말은 여기서만 정한다.

export const SHOOT_TYPE_OPTIONS = [
  { value: "ceremony", label: "본식 스냅" },
  { value: "outdoor", label: "야외 스냅" },
  { value: "iphone", label: "아이폰 스냅" },
  { value: "studio", label: "스튜디오 촬영" },
] as const;

export const WORK_TYPE_OPTIONS = [
  { value: "color", label: "색감" },
  { value: "retouch", label: "인물보정" },
  { value: "background", label: "배경 정리" },
  { value: "reels", label: "릴스 편집" },
] as const;

export const BUSINESS_TYPE_OPTIONS = [
  { value: "none", label: "비사업자" },
  { value: "simplified", label: "간이과세자" },
  { value: "general", label: "일반과세자" },
  { value: "exempt", label: "면세사업자" },
  { value: "corporation", label: "법인" },
] as const;

// 스타일 태그 예시. 편집자가 직접 더 적을 수 있다 (PRF-03). [제안]
export const STYLE_TAG_PRESETS = ["자연스러운", "화사한", "필름톤", "무드 있는", "깔끔한", "따뜻한"] as const;

export type ShootType = (typeof SHOOT_TYPE_OPTIONS)[number]["value"];
export type WorkType = (typeof WORK_TYPE_OPTIONS)[number]["value"];
export type BusinessType = (typeof BUSINESS_TYPE_OPTIONS)[number]["value"];

export const valuesOf = <T extends readonly { value: string }[]>(options: T) =>
  options.map((o) => o.value) as unknown as [T[number]["value"], ...T[number]["value"][]];
