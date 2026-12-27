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
  // 보안 헤더 (검수 2026-12-16 이슈 2). 다른 사이트가 스냅패스를 iframe에 넣지 못하게 한다(서명·결제 화면 클릭재킹).
  // 'self'로 둔다: PC 토스 결제창(iframe)이 끝나고 우리 성공 주소를 그 안에서 열어도 막히지 않게. 다른 사이트는 막힌다
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // 검색 결과에 아예 나오지 않게 (2026-12-27). 과제용 시연 사이트라 실제 서비스로 알고 가입하는 일을 막는다.
          // 페이지·사진·파일 모두에 붙는다. robots.txt로 막지는 않는다: 막으면 구글이 이 표시를 못 읽어 이미 색인된 주소가 남는다
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, noimageindex" },
        ],
      },
    ];
  },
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
