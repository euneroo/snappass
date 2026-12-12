import "server-only";
import { createClient } from "@supabase/supabase-js";

// 비밀 키 클라이언트. RLS를 건너뛰므로 꼭 필요한 곳에서만 쓴다:
// 결제 승인 저장(confirm_payment, service_role만 실행 가능)과 승인 전 주문 확인 (PAY-03, PAY-06),
// AI 견적의 사이트 전체 하루 횟수 세기 (개수만 읽는다)
export function createAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
