// 로그인 뒤 돌아갈 주소(next)를 안전하게 고른다 (AUTH-07).
// 우리 사이트 안의 주소("/"로 시작, "//"는 아님)만 허용해 다른 사이트로 보내는 공격을 막는다.
export function safeNext(value: unknown, fallback = "/"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  // 브라우저와 URL 해석기는 주소 속 탭·줄바꿈을 지우고 \를 /로 읽는다. "/\t/다른사이트"가 "//다른사이트"가 되지 않게 막는다 (검수 2026-12-16 이슈 1)
  if (/[\u0000-\u001F\u007F\\]/.test(value)) return fallback;
  // 마지막 확인: 풀어 본 주소가 같은 사이트인지
  const base = "https://snappass.invalid";
  try {
    if (new URL(value, base).origin !== base) return fallback;
  } catch {
    return fallback;
  }
  return value;
}

// 로그인이 필요한 화면 (IA "로그인 필요"). 나머지는 방문자도 볼 수 있다.
export const PROTECTED_PREFIXES = ["/me", "/onboarding", "/projects/new", "/deals", "/notifications"];

// 역할을 고르기 전이라도 들어갈 수 있는 곳
export const ROLE_FREE_PREFIXES = ["/onboarding", "/auth", "/login", "/privacy"];

export function startsWithAny(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isProtectedPath(pathname: string) {
  return startsWithAny(pathname, PROTECTED_PREFIXES) || /^\/projects\/[^/]+\/edit$/.test(pathname);
}
