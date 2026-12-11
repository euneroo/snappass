import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/paths";

// Google 로그인과 메일 확인 링크가 돌아오는 곳 (AUTH-02).
// 받은 코드를 세션으로 바꾼 뒤 원래 가려던 화면으로 보낸다. 역할이 없으면 proxy.ts가 /onboarding으로 보낸다.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  return NextResponse.redirect(new URL(`/login?error=callback&next=${encodeURIComponent(next)}`, request.url));
}
