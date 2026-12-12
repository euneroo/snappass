import "server-only";
import { generateText, NoObjectGeneratedError, Output } from "ai";
import { z } from "zod";
import { DIFFICULTY_OPTIONS, labelOf, SHOOT_TYPE_OPTIONS, valuesOf, WORK_TYPE_OPTIONS } from "@/lib/labels";
import { PER_DAY, standardDays } from "@/lib/money";

// 보정 특화 AI 견적 (AI-01~05, RFP 3.5). Vercel AI SDK를 서버에서만 쓴다.
// AI는 작업별 단가와 근거만 정한다. 금액(단가 × 수량)과 합계는 코드가 계산한다 → 계산 실수가 들어오지 않는다.
// 키: 로컬은 AI_GATEWAY_API_KEY, Vercel에서는 배포가 주는 OIDC 토큰을 AI Gateway가 쓴다.
// 모델: AI Gateway 무료 크레딧으로 쓸 수 있는 모델 중 한국어 견적이 가장 그럴듯한 것 (2026-12-12 비교: gemini-2.5-flash, gpt-5-mini, gpt-5.4-nano)

export const AI_MODEL = process.env.AI_MODEL || "google/gemini-2.5-flash";

export const estimateInput = z.object({
  shoot_type: z.enum(valuesOf(SHOOT_TYPE_OPTIONS)),
  description: z.string().trim().min(10, "설명을 10자 이상 적어야 견적을 볼 수 있어요.").max(5000),
  difficulty: z.enum(valuesOf(DIFFICULTY_OPTIONS)),
  works: z
    .array(z.object({ work_type: z.enum(valuesOf(WORK_TYPE_OPTIONS)), quantity: z.number().int().min(1).max(100000) }))
    .min(1, "맡길 작업을 하나 이상 골라야 견적을 볼 수 있어요."),
});
export type EstimateInput = z.infer<typeof estimateInput>;

// AI 응답 구조. 단가는 원 단위 양의 정수, 근거는 한두 문장
const aiSchema = z.object({
  items: z.array(
    z.object({
      work_type: z.enum(valuesOf(WORK_TYPE_OPTIONS)),
      name: z.string().min(1).max(40).describe("작업 이름. 예: 인물보정"),
      description: z.string().min(1).max(200).describe("이 프로젝트에서 이 작업이 무엇을 하는지 한 문장"),
      unit_price: z.number().int().positive().max(1_000_000).describe("장당 또는 편당 단가, 원 단위 정수"),
      basis: z.string().min(1).max(300).describe("단가를 이렇게 정한 근거 한두 문장"),
    }),
  ),
  note: z.string().max(300).describe("작가에게 전할 짧은 참고 한 문장"),
});

export type EstimateItem = {
  work_type: string;
  name: string;
  description: string;
  quantity: number;
  unit: "장" | "편";
  unit_price: number;
  amount: number;
  basis: string;
};
export type Estimate = { items: EstimateItem[]; total: number; note: string };

export class EstimateError extends Error {}

export async function runEstimate(input: EstimateInput, market: { photoMedian: number | null; reelMedian: number | null }): Promise<Estimate> {
  const std = standardDays(input.works, input.difficulty);
  const lines = input.works.map(
    (w) =>
      `- ${labelOf(WORK_TYPE_OPTIONS, w.work_type)}(${w.work_type}) ${w.quantity}${w.work_type === "reels" ? "편" : "장"}, 하루 처리량 ${PER_DAY[w.work_type][input.difficulty]}`,
  );

  let output: z.infer<typeof aiSchema>;
  try {
    const res = await generateText({
      model: AI_MODEL,
      abortSignal: AbortSignal.timeout(40_000),
      output: Output.object({ schema: aiSchema }),
      system: [
        "너는 한국 웨딩 사진 보정 외주 시장의 견적 도우미다.",
        "작가가 편집자에게 맡길 작업마다 장당(릴스는 편당) 단가를 원 단위 정수로 정하고, 근거를 짧고 쉬운 한국어로 적는다.",
        "요청에 있는 작업만, 작업마다 정확히 한 번씩 답한다. 총액은 계산하지 않는다.",
        "난이도가 까다로움이면 보통보다 높게, 설명에 체형 보정·합성·어두운 원본 같은 말이 있으면 근거에 반영한다.",
        "모르는 것은 지어내지 말고 '일반적인 시장 범위' 수준으로 말한다.",
      ].join("\n"),
      prompt: [
        `촬영 종류: ${labelOf(SHOOT_TYPE_OPTIONS, input.shoot_type)}`,
        `난이도: ${labelOf(DIFFICULTY_OPTIONS, input.difficulty)}`,
        `작업:\n${lines.join("\n")}`,
        `표준 작업일: ${std}일`,
        `스냅패스 편집자들이 적어 둔 기본 단가 중앙값(주로 인물보정 기준): 사진 장당 ${market.photoMedian ? `${market.photoMedian}원` : "자료 없음"}, 릴스 편당 ${market.reelMedian ? `${market.reelMedian}원` : "자료 없음"}`,
        `작가의 설명:\n"""${input.description}"""`,
      ].join("\n\n"),
    });
    output = res.output;
  } catch (e) {
    if (NoObjectGeneratedError.isInstance(e)) throw new EstimateError("AI 답변이 정해 둔 형식과 달라 저장하지 않았어요. 다시 시도해 주세요.");
    if (e instanceof Error && e.name === "TimeoutError") throw new EstimateError("AI 답변이 늦어요. 잠시 후 다시 시도해 주세요.");
    throw new EstimateError("AI 견적을 받지 못했어요. 잠시 후 다시 시도해 주세요.");
  }

  // 구조 검증 뒤 한 번 더: 요청한 작업이 하나도 빠지거나 겹치지 않아야 한다 (AI-04)
  const parsed = aiSchema.safeParse(output);
  if (!parsed.success) throw new EstimateError("AI 답변에 빠진 값이 있어 저장하지 않았어요. 다시 시도해 주세요.");
  const byType = new Map(parsed.data.items.map((i) => [i.work_type, i]));
  if (byType.size !== parsed.data.items.length || input.works.some((w) => !byType.has(w.work_type)) || byType.size !== input.works.length) {
    throw new EstimateError("AI 답변의 작업 목록이 요청과 달라 저장하지 않았어요. 다시 시도해 주세요.");
  }

  const items: EstimateItem[] = input.works.map((w) => {
    const a = byType.get(w.work_type)!;
    return {
      work_type: w.work_type,
      name: a.name,
      description: a.description,
      quantity: w.quantity,
      unit: w.work_type === "reels" ? "편" : "장",
      unit_price: a.unit_price,
      amount: a.unit_price * w.quantity,
      basis: a.basis,
    };
  });
  const total = items.reduce((s, i) => s + i.amount, 0);
  if (!Number.isSafeInteger(total) || total <= 0) throw new EstimateError("AI 견적 금액이 올바르지 않아 저장하지 않았어요. 다시 시도해 주세요.");
  return { items, total, note: parsed.data.note };
}
