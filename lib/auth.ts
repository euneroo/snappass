import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Viewer } from "@/components/home/sample";

export type Role = "client" | "editor";

export type Me = {
  id: string;
  email: string | null;
  role: Role | null;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
};

// 지금 로그인한 사람. 한 번의 화면 그리기 안에서는 한 번만 읽는다.
// getClaims는 토큰 서명을 확인하므로 서버에서 믿고 쓸 수 있다.
export const getMe = cache(async (): Promise<Me | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, name, avatar_url, bio")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    role: (profile?.role as Role | null) ?? null,
    name: profile?.name ?? "",
    avatarUrl: profile?.avatar_url ?? null,
    bio: profile?.bio ?? null,
  };
});

// 헤더와 홈에서 쓰는 보는 사람 구분
export async function getViewer(): Promise<{ viewer: Viewer; me: Me | null; unread: number }> {
  const me = await getMe();
  if (!me?.role) return { viewer: "guest", me, unread: 0 };

  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  return { viewer: me.role, me, unread: count ?? 0 };
}

// 로그인이 꼭 필요한 화면과 Server Action에서 부른다. proxy.ts가 먼저 거르지만 여기서 다시 확인한다.
export async function requireMe(next: string): Promise<Me> {
  const me = await getMe();
  if (!me) redirect(`/login?next=${encodeURIComponent(next)}`);
  return me;
}
