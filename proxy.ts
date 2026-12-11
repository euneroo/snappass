import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isProtectedPath, ROLE_FREE_PREFIXES, safeNext, startsWithAny } from "@/lib/paths";

// 요청마다 Supabase 세션을 갱신하고(AUTH-04), 화면 이동을 미리 걸러 준다.
// - 로그인이 필요한 화면에 방문자가 오면 /login?next=… (AUTH-05, AUTH-07)
// - 역할을 아직 안 고른 사람은 어디서든 /onboarding (AUTH-06)
// 이건 빠른 1차 확인이다. 실제 권한은 서버 함수와 RLS가 다시 확인한다.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  // 인증 쿠키를 쓸 때 라이브러리가 함께 주는 캐시 금지 헤더 (다른 사람에게 세션이 캐시되지 않게)
  const authHeaders: Record<string, string> = {};

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.assign(authHeaders, headers);
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // getClaims가 세션을 확인하고 필요하면 갱신한다. 이 줄과 위 생성 사이에 다른 코드를 넣지 않는다.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  const { pathname, search } = request.nextUrl;
  const here = `${pathname}${search}`;

  // 갱신된 세션 쿠키를 잃지 않도록, 다른 곳으로 보낼 때도 쿠키를 옮겨 담는다.
  const redirectTo = (path: string) => {
    const res = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((cookie) => res.cookies.set(cookie));
    Object.entries(authHeaders).forEach(([key, value]) => res.headers.set(key, value));
    return res;
  };

  if (!userId) {
    if (isProtectedPath(pathname)) {
      return redirectTo(`/login?next=${encodeURIComponent(here)}`);
    }
    return response;
  }

  if (pathname === "/login") {
    return redirectTo(safeNext(request.nextUrl.searchParams.get("next")));
  }

  if (!startsWithAny(pathname, ROLE_FREE_PREFIXES)) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
    if (!profile?.role) {
      return redirectTo(`/onboarding?next=${encodeURIComponent(here)}`);
    }
  }

  return response;
}

export const config = {
  matcher: [
    // 정적 파일, 이미지 최적화, 파비콘, public 폴더 그림은 거르지 않는다
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)",
  ],
};
