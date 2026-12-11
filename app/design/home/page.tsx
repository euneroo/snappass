import type { Metadata } from "next";
import { HomePreview } from "./home-preview";

export const metadata: Metadata = {
  title: "홈 미리보기 | 스냅패스",
  robots: { index: false, follow: false },
};

export default function HomePreviewPage() {
  return <HomePreview />;
}
