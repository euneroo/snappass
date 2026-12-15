import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Viewer } from "@/components/home/sample";

// 헤더 메뉴는 IA "헤더 메뉴" 절을 따른다. 미확인 알림 수는 NTF-04.
const MENUS: Record<Viewer, { href: string; label: string }[]> = {
  guest: [
    { href: "/projects", label: "프로젝트" },
    { href: "/editors", label: "편집자" },
  ],
  client: [
    { href: "/projects", label: "프로젝트" },
    { href: "/editors", label: "편집자" },
    { href: "/projects/new", label: "프로젝트 등록" },
    { href: "/me/projects", label: "내 프로젝트" },
  ],
  editor: [
    { href: "/projects", label: "프로젝트" },
    { href: "/editors", label: "편집자" },
    { href: "/me/applications", label: "내 지원 현황" },
    { href: "/me/bookmarks", label: "북마크" },
  ],
};

export function SiteHeader({
  viewer,
  unread = 0,
  overlay = false,
}: {
  viewer: Viewer;
  unread?: number;
  overlay?: boolean; // 랜딩 첫 화면: 사진 위에 투명하게 뜬다
}) {
  return (
    <header className={overlay ? "absolute inset-x-0 top-0 z-10 bg-transparent" : "border-b border-zinc-200 bg-white"}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 md:gap-x-8 md:px-8">
        <Link href="/" className="flex items-center py-1.5">
          <Image src="/brand/logo.png" alt="snap pass 스냅패스 홈" width={739} height={522} className="h-9 w-auto" />
        </Link>

        <nav
          aria-label="주 메뉴"
          className={cn(
            "min-w-0",
            // 메뉴가 둘이면(로그인 전) 휴대폰에서도 로고 옆 한 줄에 둔다
            MENUS[viewer].length <= 2 ? "flex-1" : "order-3 -mx-1 w-full overflow-x-auto md:order-none md:mx-0 md:w-auto md:flex-1",
          )}
        >
          <ul className="flex gap-1 whitespace-nowrap">
            {MENUS[viewer].map((m) => (
              <li key={m.href}>
                <Link
                  href={m.href}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-[0.95rem] text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
                >
                  {m.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1">
          {viewer === "guest" ? (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-md px-4 text-[0.95rem] font-semibold text-zinc-900 hover:bg-zinc-100"
            >
              로그인
            </Link>
          ) : (
            <>
              <Link
                href="/notifications"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-[0.95rem] text-zinc-700 hover:bg-zinc-100"
              >
                알림
                {unread > 0 && (
                  <span
                    className={cn(
                      "inline-flex min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-brand-foreground tabular-nums",
                    )}
                    aria-label={`안 읽은 알림 ${unread}개`}
                  >
                    {unread}
                  </span>
                )}
              </Link>
              <Link
                href="/me"
                className="inline-flex min-h-11 items-center rounded-md px-3 text-[0.95rem] text-zinc-700 hover:bg-zinc-100"
              >
                프로필
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
