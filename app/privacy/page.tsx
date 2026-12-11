import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "개인정보처리방침 · 스냅패스",
  description: "스냅패스가 어떤 정보를 왜 받고 어떻게 다루는지 안내합니다.",
};

// Google OAuth 앱 게시에 필요한 공개 페이지. 내용이 바뀌면 시행일을 고친다.
const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "1. 받는 정보",
    body: [
      "가입과 로그인: 이메일 주소, 비밀번호(암호화되어 저장), Google 로그인 시 이름과 프로필 사진.",
      "서비스 이용: 역할(작가 또는 편집자), 프로필 소개, 보정 스타일 예시 사진, 프로젝트·지원·계약·리뷰 기록.",
      "결제: 결제 금액과 결제 결과. 카드 번호는 결제대행사가 처리하며 스냅패스에 저장하지 않습니다.",
    ],
  },
  {
    title: "2. 쓰는 곳",
    body: [
      "로그인과 계정 구분, 작가와 편집자 연결, 계약·결제·정산 기록 관리, 알림 보내기에만 씁니다.",
      "광고나 마케팅에는 쓰지 않습니다.",
    ],
  },
  {
    title: "3. 맡기는 곳",
    body: [
      "Supabase: 계정과 데이터 저장.",
      "Vercel: 웹사이트 운영.",
      "Google: Google 로그인.",
      "토스페이먼츠: 테스트 결제 처리.",
      "AI 견적: 견적을 계산할 때 프로젝트 설명 글을 AI 모델 제공사에 보냅니다. 사진은 보내지 않습니다.",
    ],
  },
  {
    title: "4. 보관과 삭제",
    body: [
      "탈퇴하면 계정 정보를 지웁니다. 거래 기록은 상대방과의 분쟁에 대비해 필요한 기간만 보관합니다.",
      "언제든 내 정보의 열람, 수정, 삭제를 요청할 수 있습니다.",
    ],
  },
  {
    title: "5. 이 서비스에 대해",
    body: [
      "스냅패스는 코드잇 풀스택 과정의 개인 과제 프로젝트입니다. 실제 거래와 결제는 일어나지 않으며, 결제는 테스트 모드로만 동작합니다.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-12 md:py-16">
      <Link href="/" className="text-sm text-zinc-600 hover:text-zinc-900">
        ← 스냅패스 홈
      </Link>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-zinc-900">
        개인정보처리방침
      </h1>
      <p className="mt-2 text-sm text-zinc-600">시행일 2026년 12월 12일</p>

      <div className="mt-10 space-y-9">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-base font-semibold text-zinc-900">
              {section.title}
            </h2>
            <ul className="mt-3 space-y-2 text-[15px] leading-7 text-zinc-700">
              {section.body.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
