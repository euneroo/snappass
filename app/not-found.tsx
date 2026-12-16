import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/page-shell";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "페이지를 찾을 수 없어요 · 스냅패스" };

// 없는 주소, 지워진 프로젝트, 볼 권한이 없는 거래에서 보인다 (notFound()).
// 모든 화면과 함께 실리므로 클라이언트 컴포넌트를 쓰지 않는다.
export default function NotFound() {
  return (
    <PageShell width="narrow">
      <p className="text-sm text-zinc-500 tabular-nums">404</p>
      <h1 className="mt-2 text-[1.625rem] leading-[1.3] font-medium sm:text-[2rem]">페이지를 찾을 수 없어요</h1>
      <p className="mt-3 text-[0.95rem] leading-relaxed text-zinc-600">
        주소가 바뀌었거나, 지워졌거나, 볼 수 있는 사람이 정해진 페이지예요.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link
          href="/"
          className={cn(buttonVariants(), "h-11 rounded-md px-5 text-[0.95rem] font-semibold")}
        >
          홈으로 가기
        </Link>
        <Link
          href="/projects"
          className={cn(buttonVariants({ variant: "outline" }), "h-11 rounded-md px-5 text-[0.95rem]")}
        >
          프로젝트 둘러보기
        </Link>
      </div>
    </PageShell>
  );
}
