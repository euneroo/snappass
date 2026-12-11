import { HomeView } from "@/components/home/home-view";

// 로그인이 연결되면 세션의 역할로 viewer를 정한다 (AUTH-06, IA 홈 분기).
export default function Home() {
  return <HomeView viewer="guest" />;
}
