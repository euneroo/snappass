import Link from "next/link";
import { EmptyState, PageShell } from "@/components/page-shell";

// 역할이 맞지 않는 화면에 들어왔을 때 (화면 설계 1-7 "권한 없음")
export function NotForYou({ who = "작가" }: { who?: "작가" | "편집자" }) {
  return (
    <PageShell width="narrow">
      <EmptyState title={`${who}만 쓸 수 있는 화면이에요`}>
        <Link href="/" className="font-semibold text-brand underline underline-offset-4">
          홈으로
        </Link>
      </EmptyState>
    </PageShell>
  );
}
