// 날짜 표시는 한국 시간 기준 (화면 설계 1-7 날짜 규칙)
const TZ = "Asia/Seoul";

// "2026-12-18" 같은 한국 날짜 문자열
export function kstDate(d: Date | string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));
}

export function monthDay(d: Date | string): string {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, month: "long", day: "numeric" }).format(new Date(d));
}

// 한국 날짜로 며칠 남았는지 (오늘이면 0)
export function daysLeft(d: Date | string, now = new Date()): number {
  const a = Date.parse(kstDate(d));
  const b = Date.parse(kstDate(now));
  return Math.round((a - b) / 86400000);
}

// 마감일: "12월 18일 (D-5)", 오늘이면 "오늘 마감", 지났으면 "마감일 지남"
export function deadlineLabel(end: string, now = new Date()): string {
  if (new Date(end) <= now) return "마감일 지남";
  const n = daysLeft(end, now);
  if (n <= 0) return "오늘 마감";
  return `${monthDay(end)} (D-${n})`;
}

// 입력칸의 날짜(YYYY-MM-DD)를 한국 시간의 하루 시작·끝으로
export const kstStartOf = (day: string) => `${day}T00:00:00+09:00`;
export const kstEndOf = (day: string) => `${day}T23:59:59+09:00`;

// "2026-12-12" + n일 → "2026-12-19"
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// 거래 납기 (규칙 19-3): 결제일과 원본 링크를 처음 받은 날 중 늦은 날 + 작업일.
// 원본이 오기 전에는 납기를 세지 않으므로 null.
export function dueAtOf(paidAt: string | null | undefined, originalsAt: string | null | undefined, workDays: number): string | null {
  if (!paidAt || !originalsAt) return null;
  const start = Math.max(new Date(paidAt).getTime(), new Date(originalsAt).getTime());
  return new Date(start + workDays * 86_400_000).toISOString();
}
