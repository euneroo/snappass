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

export const DIFFICULTY_OPTIONS = [
  { value: "normal", label: "보통" },
  { value: "hard", label: "까다로움" },
] as const;

// 난이도 예시 (상태 규칙표 "등록·난이도·작업일")
export const DIFFICULTY_EXAMPLES: Record<string, { normal: string; hard: string }> = {
  retouch: { normal: "피부, 잡티, 가벼운 체형 정리", hard: "체형·얼굴형 크게 조정, 합성, 어둡거나 흔들린 원본" },
  color: { normal: "톤 맞추기, 노출·화이트밸런스 보정", hard: "조명이 제각각인 컷 통일, 특정 필름 톤 재현" },
  background: { normal: "작은 사물·사람 지우기", hard: "큰 사물 지우기, 배경 확장·교체" },
  reels: { normal: "컷 편집, 자막, 음악", hard: "모션 그래픽, 색보정, 여러 카메라 소스" },
};

// 화면에 보이는 프로젝트 상태. 모집 예정·마감일 지남은 날짜로 계산한다 (규칙 2)
export type ShownStatus =
  | "upcoming" | "recruiting" | "closed" | "contracting" | "working" | "reviewing" | "completed" | "cancelled";

export const STATUS_LABEL: Record<ShownStatus, string> = {
  upcoming: "모집 예정",
  recruiting: "모집 중",
  closed: "모집 마감",
  contracting: "계약 대기",
  working: "작업 중",
  reviewing: "검토 중",
  completed: "완료",
  cancelled: "취소",
};

export const APPLICATION_STATUS_LABEL: Record<string, string> = {
  pending: "검토 중",
  accepted: "수락됨",
  rejected: "거절됨",
};

export const REJECT_REASON_LABEL: Record<string, string> = {
  direct: "작가가 거절했어요",
  other_accepted: "다른 지원자와 진행하게 됐어요",
  closed: "모집이 마감됐어요",
  editor_declined: "바뀐 조건을 거부했어요",
  project_cancelled: "프로젝트가 취소됐어요",
};

export const labelOf = (options: readonly { value: string; label: string }[], value: string) =>
  options.find((o) => o.value === value)?.label ?? value;
