import Link from "next/link";

// 로그인·역할 선택처럼 메뉴가 필요 없는 화면의 틀
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#f7f7f6] text-zinc-950">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center px-5 py-3 md:px-8">
          <Link href="/" className="flex items-baseline gap-2 py-2">
            <span className="text-[1.05rem] font-extrabold tracking-[-0.02em]">SNAP PASS</span>
            <span className="text-sm text-zinc-500">스냅패스</span>
          </Link>
        </div>
      </header>
      <main className="flex flex-1 justify-center px-5 py-12 md:py-16">{children}</main>
    </div>
  );
}
