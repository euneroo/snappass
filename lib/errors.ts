// DB 함수 오류 문구를 화면용으로 다듬는다. 금액 "300000 원" → "300,000원"
export function friendly(message: string): string {
  return message.replace(/(\d{4,}) ?원/g, (_, n: string) => `${Number(n).toLocaleString("ko-KR")}원`);
}
