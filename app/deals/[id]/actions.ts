"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMe } from "@/lib/auth";
import { friendly } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

// 거래 상세에서 하는 일. 본인·상태·횟수 확인은 모두 DB 함수가 다시 한다 (상태 규칙표 5장 묶음)
export type DealResult = { ok?: boolean; error?: string };

const uuid = z.uuid();

async function call(contractId: string, fn: string, args: Record<string, unknown>): Promise<DealResult> {
  await requireMe(`/deals/${contractId}`);
  if (!uuid.safeParse(contractId).success) return { error: "거래를 찾을 수 없어요." };
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

// 서명 (CTR-02). 동의 체크는 화면과 여기서 함께 확인한다
export async function signContract(contractId: string, agreed: boolean) {
  if (!agreed) return { error: "계약서 내용에 동의해야 서명할 수 있어요." };
  return call(contractId, "sign_contract", { p_contract_id: contractId });
}

// 서명 전 취소 (CTR-04). cancel_deal은 프로젝트 id를 받는다
export async function cancelDeal(contractId: string, projectId: string) {
  if (!uuid.safeParse(projectId).success) return { error: "거래를 찾을 수 없어요." };
  return call(contractId, "cancel_deal", { p_project_id: projectId });
}

// 원본 사진 링크 보내기·바꾸기 (DLV-00, 규칙 19-1): 작가만, 결제 뒤에만 (DB 함수가 다시 확인)
const linkSchema = z.string().trim().regex(/^https?:\/\/\S+$/i, "드라이브 링크를 https:// 로 시작하는 주소로 넣어 주세요.").max(2000);
export async function shareOriginals(contractId: string, url: string) {
  const p = linkSchema.safeParse(url);
  if (!p.success) return { error: p.error.issues[0].message };
  return call(contractId, "share_originals", { p_contract_id: contractId, p_url: p.data });
}

// 납품 (DLV-01): 드라이브 링크만
const deliverySchema = z.object({
  url: z.string().trim().regex(/^https?:\/\/\S+$/i, "드라이브 링크를 https:// 로 시작하는 주소로 넣어 주세요.").max(2000),
  message: z.string().trim().max(2000, "메시지는 2,000자까지예요.").optional(),
});
export async function submitDelivery(contractId: string, url: string, message: string) {
  const p = deliverySchema.safeParse({ url, message: message || undefined });
  if (!p.success) return { error: p.error.issues[0].message };
  return call(contractId, "submit_delivery", { p_contract_id: contractId, p_file_url: p.data.url, p_message: p.data.message ?? null });
}

// 수정 요청 (DLV-02)
export async function requestRevision(contractId: string, text: string) {
  const t = text.trim();
  if (!t) return { error: "수정할 내용을 적어 주세요." };
  if (t.length > 2000) return { error: "수정 요청은 2,000자까지예요." };
  return call(contractId, "request_revision", { p_contract_id: contractId, p_request: t });
}

// 완료 승인 (STL-01, STL-02): 완료 + 정산 생성이 한 번에
export async function approveCompletion(contractId: string) {
  return call(contractId, "approve_completion", { p_contract_id: contractId });
}

// 리뷰 (REV-01~03)
const reviewSchema = z.object({
  rating: z.number().int().min(1, "별점을 골라 주세요.").max(5),
  content: z.string().trim().min(1, "리뷰를 적어 주세요.").max(2000, "리뷰는 2,000자까지예요."),
  tags: z.array(z.string().max(20)).max(10),
});
export async function writeReview(contractId: string, rating: number, content: string, tags: string[]) {
  const p = reviewSchema.safeParse({ rating, content, tags });
  if (!p.success) return { error: p.error.issues[0].message };
  return call(contractId, "write_review", {
    p_contract_id: contractId,
    p_rating: p.data.rating,
    p_content: p.data.content,
    p_tags: p.data.tags,
  });
}
