import { won } from "@/lib/money";

// 예상 원천징수 안내 (상태 규칙표 규칙 25, TAX-01~04). 저장하지 않고 화면에만 보인다.
// 3.3%는 [가정]: 실제 운영 전 세무사 확인 필요 (PRD 10장)
export const WITHHOLDING_RATE = 0.033;

export const expectedWithholding = (amount: number) => Math.floor(amount * WITHHOLDING_RATE);

export function withholdingNotice(amount: number, editorBusinessType: string): { headline: string; detail?: string; short: string } {
  if (editorBusinessType === "none") {
    const n = won(expectedWithholding(amount));
    return {
      headline: `사업소득 원천징수(3.3%) 대상일 수 있어요. 예상 ${n} · 신고는 작가님이 직접 해요.`,
      detail:
        "사업자가 아닌 개인에게 일을 맡기고 돈을 주면, 주는 쪽이 3.3%를 떼어 신고해야 할 수 있어요. 스냅패스는 이 금액을 떼지 않고 계약 금액 전체를 결제해요.",
      short: `예상 원천징수 ${n} (편집자 비사업자 · 안내용)`,
    };
  }
  return {
    headline: "편집자가 사업자예요. 세금계산서나 현금영수증을 편집자에게 요청하세요.",
    short: "편집자 사업자 · 세금계산서 요청 (안내용)",
  };
}
