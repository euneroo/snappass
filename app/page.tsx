import { HomeView } from "@/components/home/home-view";
import { getViewer } from "@/lib/auth";

// 홈 (IA 홈). 로그인한 사람의 역할에 따라 강조 버튼과 메뉴가 다르다 (AUTH-06)
export default async function Home() {
  const { viewer, unread } = await getViewer();
  return <HomeView viewer={viewer} unread={unread} />;
}
