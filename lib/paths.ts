// 로그인 뒤 돌아갈 주소(next)를 안전하게 고른다 (AUTH-07).
// 우리 사이트 안의 주소("/"로 시작, "//"는 아님)만 허용해 다른 사이트로 보내는 공격을 막는다.
export function safeNext(value: unknown, fallback = "/"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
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
