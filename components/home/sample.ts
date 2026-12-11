// 시드 데이터가 생기기 전까지 홈 화면에 쓰는 시연용 예시.
// DB가 연결되면 이 파일 대신 서버에서 읽어 온다 (REC-02, SRCH).

export type Viewer = "guest" | "client" | "editor";

export const SHOOT_TYPES = [
  { value: "ceremony", label: "본식 스냅" },
  { value: "outdoor", label: "야외 스냅" },
  { value: "iphone", label: "아이폰 스냅" },
  { value: "studio", label: "스튜디오 촬영" },
] as const;

export type SampleProject = {
  id: string;
  title: string;
  shootType: string;
  works: string;
  difficulty: "보통" | "까다로움";
  within3Days: boolean;
  budget: number;
  perPhoto: string | null; // "장당 약 3,750원". 작업이 여러 종류면 null
  revisions: number;
  deadline: string;
};

export const SAMPLE_PROJECTS: SampleProject[] = [
  {
    id: "sample-1",
    title: "본식 실내 컷 인물보정 30장",
    shootType: "본식 스냅",
    works: "인물보정 30장",
    difficulty: "보통",
    within3Days: false,
    budget: 450000,
    perPhoto: "장당 약 15,000원",
    revisions: 2,
    deadline: "12월 14일",
  },
  {
    id: "sample-2",
    title: "야외 역광 컷 색감 통일과 피부 정리",
    shootType: "야외 스냅",
    works: "색감 200장 · 인물보정 20장",
    difficulty: "까다로움",
    within3Days: true,
    budget: 620000,
    perPhoto: null,
    revisions: 2,
    deadline: "12월 13일",
  },
  {
    id: "sample-3",
    title: "아이폰 스냅 하이라이트 릴스 1편",
    shootType: "아이폰 스냅",
    works: "릴스 편집 1편",
    difficulty: "보통",
    within3Days: false,
    budget: 180000,
    perPhoto: null,
    revisions: 2,
    deadline: "12월 18일",
  },
];

export const SAMPLE_EDITS = [
  { studio: "결 리터칭", tags: "자연스러운 피부 · 따뜻한 톤", price: 12000, tone: "#8c8c8c" },
  { studio: "온도 보정소", tags: "또렷한 윤곽 · 맑은 톤", price: 15000, tone: "#959595" },
  { studio: "무늬 에디트", tags: "필름 톤 · 낮은 대비", price: 10000, tone: "#868686" },
];

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
