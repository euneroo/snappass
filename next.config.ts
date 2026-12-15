import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  // 이미지 화질 허용 목록 (Next.js 16부터 필수). 기본 75, 랜딩 첫 화면 사진처럼 큰 사진은 90
  images: {
    qualities: [75, 90],
  },
  // Cache Components는 끈다 (2026-12-11 결정). 로그인 정보를 읽는 화면마다 Suspense가 필요해
  // 과제 일정에 부담이 된다. partialPrefetching은 Cache Components가 있어야 해서 함께 뺐다.
  // 다음 메이저 버전에서는 기본으로 켜진다고 하니, 업그레이드할 때 다시 본다.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
