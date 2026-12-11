// 돈과 일수 계산 (순수 함수). 숫자는 상태 규칙표 v0.8 "등록·난이도·작업일"과 PRD 9장에서 가져온다.
// DB 함수 calc_standard_days, approve_completion과 같은 식이어야 한다. 바꾸면 둘 다 바꾼다.

export type WorkInput = { work_type: string; quantity: number };
export type Difficulty = "normal" | "hard";

// 작업별 하루 처리량 [가정: 편집자 확인 필요, PRD 10장]
export const PER_DAY: Record<string, Record<Difficulty, number>> = {
  color: { normal: 300, hard: 150 },
  retouch: { normal: 30, hard: 15 },
  background: { normal: 40, hard: 20 },
  reels: { normal: 1, hard: 0.5 },
};

export const FEE_RATE = 0.1;

// 표준 작업일: 작업마다 올림(수량 ÷ 하루 처리량)을 더하고 최소 1일 (PRJ-04)
export function standardDays(works: WorkInput[], difficulty: Difficulty): number {
  let total = 0;
  for (const w of works) {
    const per = PER_DAY[w.work_type]?.[difficulty];
    if (!per || !(w.quantity > 0)) continue;
    total += Math.ceil(w.quantity / per);
  }
  return Math.max(total, 1);
}

// 급한 작업 할증 추천 비율 (PRJ-05): 표준 이상 0, 표준보다 짧으면 +20%, 절반 미만이면 +50% [가정]
export function surchargeRate(workDays: number, standard: number): number {
  if (!(workDays > 0) || workDays >= standard) return 0;
  if (workDays < standard / 2) return 0.5;
  return 0.2;
}

// 수수료는 원 미만 버림 (approve_completion과 같다)
export const feeOf = (amount: number) => Math.floor(amount * FEE_RATE);
export const netOf = (amount: number) => amount - feeOf(amount);

// 장당(편당) 약 금액: 작업이 한 종류일 때만. 릴스면 편당 (규칙 0, APP-03)
export function perUnit(budget: number, works: WorkInput[]): { amount: number; unit: "장" | "편" } | null {
  if (works.length !== 1 || !(works[0].quantity > 0)) return null;
  return { amount: Math.round(budget / works[0].quantity), unit: works[0].work_type === "reels" ? "편" : "장" };
}

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
