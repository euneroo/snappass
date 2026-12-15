import { notFound } from "next/navigation";

// 디자인 미리보기(/design, /design/home)는 만드는 동안만 쓴다.
// 배포 주소(Vercel production)에서는 없는 페이지로 보이고, 로컬과 미리보기 배포에서는 그대로 열린다.
export default function DesignLayout({ children }: LayoutProps<"/design">) {
  if (process.env.VERCEL_ENV === "production") notFound();
  return children;
}
