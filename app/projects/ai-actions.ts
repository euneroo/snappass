"use server";

import { requireMe } from "@/lib/auth";
import { EstimateError, estimateInput, runEstimate, type Estimate, type EstimateInput } from "@/lib/ai-estimate";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type EstimateResult = { ok: true; id: string; estimate: Estimate } | { ok: false; error: string };

const HOURLY_LIMIT = 10; // 한 사람이 한 시간에
const DAILY_SITE_LIMIT = 200; // 사이트 전체가 하루에. 계정을 여러 개 만들어 무료 크레딧을 다 쓰는 것을 막는다

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

// AI 견적 받기 (AI-01~04). 검증을 통과한 결과만 ai_estimates에 남기고, 프로젝트를 등록하면 연결된다 (AI-05)
export async function estimateProject(raw: EstimateInput): Promise<EstimateResult> {
  const me = await requireMe("/projects/new");
  if (me.role !== "client") return { ok: false, error: "작가만 AI 견적을 볼 수 있어요." };

  const parsed = estimateInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await supabase
    .from("ai_estimates")
    .select("id", { count: "exact", head: true })
    .eq("client_id", me.id)
    .gte("created_at", since);
  if ((count ?? 0) >= HOURLY_LIMIT) return { ok: false, error: "AI 견적은 한 시간에 10번까지 볼 수 있어요. 조금 뒤에 다시 해 주세요." };

  // 다른 사람의 견적 수는 RLS로 안 보이므로 비밀 키 클라이언트로 개수만 센다
  const { count: siteCount } = await createAdminClient()
    .from("ai_estimates")
    .select("id", { count: "exact", head: true })
    .gte("created_at", new Date(Date.now() - 86400_000).toISOString());
  if ((siteCount ?? 0) >= DAILY_SITE_LIMIT) return { ok: false, error: "오늘은 AI 견적을 더 볼 수 없어요. 내일 다시 해 주세요. 예산은 직접 적어도 돼요." };

  const { data: prices } = await supabase.from("editor_profiles").select("photo_price, reel_price");
  const market = {
    photoMedian: median((prices ?? []).map((p) => p.photo_price).filter((n): n is number => !!n)),
    reelMedian: median((prices ?? []).map((p) => p.reel_price).filter((n): n is number => !!n)),
  };

  let estimate: Estimate;
  try {
    estimate = await runEstimate(parsed.data, market);
  } catch (e) {
    return { ok: false, error: e instanceof EstimateError ? e.message : "AI 견적을 받지 못했어요. 잠시 후 다시 시도해 주세요." };
  }

  const { data, error } = await supabase
    .from("ai_estimates")
    .insert({ client_id: me.id, input: parsed.data, items: estimate.items, total_amount: estimate.total })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "AI 견적을 저장하지 못했어요. 다시 시도해 주세요." };

  return { ok: true, id: data.id, estimate };
}
