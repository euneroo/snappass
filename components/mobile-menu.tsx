"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// 휴대폰 헤더의 "메뉴". 다른 화면으로 가면 닫는다 (헤더는 화면이 바뀌어도 그대로 남기 때문)
export function MobileMenu({ items, itemClass }: { items: { href: string; label: string }[]; itemClass: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  return (
    <details ref={ref} className="group relative md:hidden">
      <summary className={`${itemClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        <span className="group-open:hidden">메뉴</span>
        <span className="hidden group-open:inline">닫기</span>
      </summary>
      <ul className="absolute right-0 z-20 mt-1 w-48 rounded-md border border-zinc-200 bg-white py-1 shadow-lg">
        {items.map((m) => (
          <li key={m.href}>
            <Link
              href={m.href}
              aria-current={pathname === m.href ? "page" : undefined}
              className="flex min-h-11 items-center px-4 text-[0.95rem] text-zinc-800 hover:bg-zinc-100 aria-[current=page]:font-semibold"
            >
              {m.label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
