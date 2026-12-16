"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

// 지금 보고 있는 메뉴를 고른다. "/projects/new"에서는 "프로젝트"가 아니라 "프로젝트 등록"이 켜지도록
// 주소가 가장 길게 맞는 메뉴 하나만 고른다
export function activeHref(pathname: string, hrefs: string[]) {
  return hrefs
    .filter((h) => pathname === h || pathname.startsWith(`${h}/`))
    .sort((a, b) => b.length - a.length)[0];
}

// 누른 뒤 다음 화면이 오기 전까지 메뉴 아래에 얇은 줄이 차오른다.
// 자리를 늘 차지하고 투명도만 바꿔서 글자가 밀리지 않는다
function PendingBar() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-3 bottom-1.5 h-0.5 origin-left rounded-full bg-zinc-400 opacity-0",
        pending && "animate-[nav-pending_1.2s_ease-out_forwards] opacity-100",
      )}
    />
  );
}

export function NavLinks({
  items,
  itemClass,
}: {
  items: { href: string; label: string }[];
  itemClass: string;
}) {
  const pathname = usePathname();
  const current = activeHref(pathname, items.map((m) => m.href));
  return (
    <ul className="flex gap-1 whitespace-nowrap">
      {items.map((m) => (
        <li key={m.href}>
          <NavLink href={m.href} current={m.href === current} className={itemClass}>
            {m.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export function NavLink({
  href,
  current,
  className,
  children,
}: {
  href: string;
  current: boolean;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        className,
        "relative",
        // 지금 보는 메뉴: 굵은 글씨 + 아래 먹색 줄
        "aria-[current=page]:font-semibold aria-[current=page]:text-zinc-950",
        "after:pointer-events-none after:absolute after:inset-x-3 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-brand after:opacity-0 aria-[current=page]:after:opacity-100",
      )}
    >
      {children}
      <PendingBar />
    </Link>
  );
}

// 헤더 오른쪽 "알림", "프로필"처럼 메뉴 목록 밖에 있는 링크
export function HeaderLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <NavLink href={href} current={pathname === href} className={className}>
      {children}
    </NavLink>
  );
}
