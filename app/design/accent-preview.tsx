"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

type Preset = { name: string; hex: string; group: string };

// 흰 글씨 대비 4.5:1 이상인 색만 후보로 둔다.
const PRESETS: Preset[] = [
  { group: "차분함", name: "잉크 블랙", hex: "#18181B" },
  { group: "차분함", name: "차콜", hex: "#3F3F46" },
  { group: "차분함", name: "슬레이트 네이비", hex: "#334155" },
  { group: "따뜻함", name: "에스프레소", hex: "#5B3A29" },
  { group: "따뜻함", name: "테라코타", hex: "#B4532A" },
  { group: "따뜻함", name: "버건디", hex: "#881337" },
  { group: "따뜻함", name: "로즈", hex: "#BE185D" },
  { group: "개성", name: "플럼", hex: "#6B2A5C" },
  { group: "개성", name: "딥 바이올렛", hex: "#6D28D9" },
  { group: "개성", name: "딥 인디고", hex: "#3730A3" },
  { group: "자연", name: "딥 틸", hex: "#0F766E" },
  { group: "자연", name: "포레스트", hex: "#1F4D3A" },
  { group: "자연", name: "올리브", hex: "#4D5B23" },
];

const GROUPS = ["차분함", "따뜻함", "개성", "자연"];

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function channel(v: number) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

// 흰 글씨와의 명도 대비 (WCAG)
function contrastWithWhite(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const l = 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
  return 1.05 / (l + 0.05);
}

// 상태 배지(파랑, 앰버, 초록)와 비슷한 색인지
function statusClash(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (sat < 0.3) return null;
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h >= 200 && h <= 250) return "모집 중 배지(파랑)";
  if (h >= 25 && h <= 50) return "진행 중 배지(앰버)";
  if (h >= 120 && h <= 165) return "완료 배지(초록)";
  return null;
}

const STEPS = ["계약", "결제", "작업", "검토", "완료"];
const CURRENT_STEP = 1;

export function AccentPreview() {
  const [hex, setHex] = useState("#171A20");
  const [draft, setDraft] = useState("#171A20");
  const [ringWhite, setRingWhite] = useState(false);
  const [picked, setPicked] = useState(0);

  const preset = PRESETS.find((p) => p.hex.toLowerCase() === hex.toLowerCase());
  const ratio = contrastWithWhite(hex);
  const clash = statusClash(hex);

  function apply(next: string) {
    setDraft(next);
    if (HEX_RE.test(next)) setHex(next.toUpperCase());
  }

  return (
    <div
      data-accent=""
      style={{ "--brand": hex } as React.CSSProperties}
      className="min-h-full bg-zinc-100 text-foreground"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-10 md:px-10">
        <header className="flex flex-col gap-3">
          <p className="text-sm font-medium text-zinc-600">
            디자인 미리보기 · 방향 A 라이트테이블 · 화면 예시
          </p>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
            강조색 고르기
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-zinc-700">
            강조색은 &lsquo;지금 할 일&rsquo; 버튼, 진행 단계의 현재 위치, 링크,
            입력 포커스에만 씁니다. 후보를 누르거나 직접 색을 골라 보세요. 금액과
            문구는 예시입니다.
          </p>
        </header>

        <section aria-label="강조색 고르기" className="flex flex-col gap-5 rounded-xl border bg-white p-5">
          {GROUPS.map((group) => (
            <div key={group} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
              <span className="w-14 shrink-0 text-sm font-medium text-zinc-600">{group}</span>
              <div className="flex flex-wrap gap-2">
                {PRESETS.filter((p) => p.group === group).map((p) => {
                  const selected = p.hex.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={p.hex}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => apply(p.hex)}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm transition-colors",
                        selected ? "border-zinc-900 ring-2 ring-zinc-900" : "border-zinc-200 hover:border-zinc-400",
                      )}
                    >
                      <span aria-hidden="true" className="size-5 rounded" style={{ backgroundColor: p.hex }} />
                      {p.name}
                      {selected && <Check className="size-4" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <Separator />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="accent-picker">직접 고르기</Label>
              <input
                id="accent-picker"
                type="color"
                value={hex}
                onChange={(e) => apply(e.target.value)}
                className="h-11 w-20 cursor-pointer rounded-lg border bg-white p-1"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="accent-hex">색 코드</Label>
              <Input
                id="accent-hex"
                value={draft}
                onChange={(e) => apply(e.target.value)}
                aria-invalid={!HEX_RE.test(draft)}
                className="h-11 w-36 font-mono"
                placeholder="#6D28D9"
              />
            </div>
            <div className="flex flex-col gap-1 text-sm" aria-live="polite">
              <span>
                지금 색: <strong>{preset ? preset.name : "직접 고른 색"}</strong>{" "}
                <span className="font-mono">{hex}</span>
              </span>
              <span className={ratio >= 4.5 ? "text-status-done-foreground" : "text-destructive"}>
                흰 글씨 대비 {ratio.toFixed(1)}:1 ·{" "}
                {ratio >= 4.5 ? "버튼 글씨가 잘 보여요" : "4.5:1보다 낮아 버튼 글씨가 잘 안 보여요. 더 진하게 골라 주세요"}
              </span>
              {clash && (
                <span className="text-status-progress-foreground">
                  {clash}와 비슷해 보일 수 있어요. 고르면 상태 배지 색도 함께 조정할게요
                </span>
              )}
            </div>
          </div>
        </section>

        <section aria-label="상태 배지" className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-medium text-zinc-600">상태 배지 (고정)</span>
          <Badge className="bg-status-open text-status-open-foreground">모집 중</Badge>
          <Badge className="bg-status-progress text-status-progress-foreground">작업 중</Badge>
          <Badge className="bg-status-done text-status-done-foreground">완료</Badge>
          <Badge className="bg-status-closed text-status-closed-foreground">모집 마감</Badge>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          {/* 거래 상세: 진행 단계 + 지금 할 일 */}
          <Card>
            <CardHeader>
              <CardTitle>거래 상세</CardTitle>
              <CardDescription>계약 대기 · 양측 서명 완료</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <ol className="flex items-center gap-1.5 text-xs" aria-label="진행 단계">
                {STEPS.map((step, i) => (
                  <li key={step} className="flex flex-1 items-center gap-1.5 last:flex-none">
                    <span
                      aria-current={i === CURRENT_STEP ? "step" : undefined}
                      className={cn(
                        "rounded-full px-2 py-0.5 whitespace-nowrap",
                        i < CURRENT_STEP && "font-medium text-zinc-700",
                        i === CURRENT_STEP && "border-2 border-brand font-bold text-brand",
                        i > CURRENT_STEP && "text-zinc-500",
                      )}
                    >
                      {step}
                      {i < CURRENT_STEP && " ✓"}
                    </span>
                    {i < STEPS.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-0.5 flex-1",
                          i < CURRENT_STEP ? "bg-zinc-400" : "bg-zinc-200",
                        )}
                      />
                    )}
                  </li>
                ))}
              </ol>
              <Button className="h-12 w-full text-base font-bold">결제하기</Button>
              <Button variant="outline" className="h-11 w-full">
                계약서 보기
              </Button>
            </CardContent>
          </Card>

          {/* 금액 영수증 */}
          <Card>
            <CardHeader>
              <CardTitle>금액 영수증</CardTitle>
              <CardDescription>지원서, 결제, 정산 화면에서 같이 쓰는 블록</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-2 rounded-lg border bg-zinc-50 p-4 text-sm tabular-nums">
                <div className="flex justify-between">
                  <dt className="text-zinc-600">계약 금액</dt>
                  <dd>450,000원</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-600">수수료 10%</dt>
                  <dd>−45,000원</dd>
                </div>
                <Separator className="my-1" />
                <div className="flex justify-between font-bold">
                  <dt>편집자 예상 수령액</dt>
                  <dd>405,000원</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-zinc-600">
                세금은 별도로 처리될 수 있어요 · 안내용이며 실제 신고 의무와 세율은
                세무사에게 확인하세요
              </p>
            </CardContent>
          </Card>

          {/* 보정 비교: 회색 작업면 */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>보정 비교</CardTitle>
              <CardDescription>
                회색 작업면 위에서 선택 테두리를 강조색으로 할지 흰색으로 할지 비교해
                보세요. 사진 자리는 회색 상자로 대신했습니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-wrap gap-2" role="group" aria-label="선택 테두리 색">
                <Button
                  variant={ringWhite ? "outline" : "default"}
                  aria-pressed={!ringWhite}
                  onClick={() => setRingWhite(false)}
                  className="h-10"
                >
                  테두리: 강조색
                </Button>
                <Button
                  variant={ringWhite ? "default" : "outline"}
                  aria-pressed={ringWhite}
                  onClick={() => setRingWhite(true)}
                  className="h-10"
                >
                  테두리: 흰색
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-lighttable p-4 md:grid-cols-4">
                {["편집자 A", "편집자 B", "편집자 C", "편집자 D"].map((name, i) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={picked === i}
                    onClick={() => setPicked(i)}
                    className="flex flex-col gap-2 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "aspect-[4/3] w-full rounded bg-[#9a9a9a]",
                        picked === i &&
                          (ringWhite
                            ? "outline-3 outline-offset-2 outline-white"
                            : "outline-3 outline-offset-2 outline-brand"),
                      )}
                    />
                    <span className="text-sm font-medium text-white">
                      {name}
                      {picked === i && " · 선택됨"}
                    </span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* 프로젝트 카드 */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap gap-1.5">
                <Badge className="bg-status-open text-status-open-foreground">모집 중</Badge>
                <Badge variant="outline">까다로움</Badge>
                <Badge variant="outline">3일 이내</Badge>
              </div>
              <CardTitle className="pt-1 text-lg">본식 스냅 인물보정 30장</CardTitle>
              <CardDescription>인물보정 30장 · 수정 2회 · 마감 D-3</CardDescription>
            </CardHeader>
            <CardContent className="flex items-end justify-between gap-4">
              <div className="tabular-nums">
                <p className="text-xl font-bold">450,000원</p>
                <p className="text-sm text-zinc-600">장당 약 15,000원</p>
              </div>
              <a href="#" className="text-sm font-semibold text-brand underline underline-offset-4">
                자세히 보기
              </a>
            </CardContent>
          </Card>

          {/* 입력과 납품 링크 */}
          <Card>
            <CardHeader>
              <CardTitle>지원서 입력 · 납품 링크</CardTitle>
              <CardDescription>입력칸을 눌러 포커스 색을 확인하세요</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="price">희망 금액</Label>
                <Input id="price" inputMode="numeric" placeholder="450,000" className="h-11" />
                <p className="text-xs text-zinc-600">공개 예산(450,000원) 이상만 적을 수 있어요</p>
              </div>
              <div className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm">
                <span className="text-zinc-700">
                  납품 2차 · 남은 수정 <span aria-label="2회 중 1회 남음">●○</span>
                </span>
                <a href="#" className="font-semibold text-brand underline underline-offset-4">
                  링크 열기
                </a>
              </div>
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
