import type { Metadata } from "next";
import { AccentPreview } from "./accent-preview";

// 디자인 결정용 미리보기 페이지. 서비스 화면이 아니며 검색에 노출하지 않는다.
// 발표 전에 지우거나 숨긴다 (agents/디자인.md).
export const metadata: Metadata = {
  title: "디자인 미리보기 | 스냅패스",
  robots: { index: false, follow: false },
};

export default function DesignPage() {
  return <AccentPreview />;
}
