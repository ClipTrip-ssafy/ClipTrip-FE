/**
 * 일정의 날짜별 색. 목록의 날짜 제목과 지도의 핀·동선을 같은 색으로 맞춘다.
 * 흰 글자가 잘 보이도록 모두 진한 톤(흰색 대비 4.5:1 이상)으로 골랐다.
 */
export const DAY_COLORS = [
  '#28766d', // 초록 (브랜드)
  '#b5561c', // 주황
  '#6b4fa0', // 보라
  '#1f63a8', // 파랑
  '#b0384f', // 장미
  '#4f7a1f', // 올리브
  '#8a5a12', // 갈색
] as const

export function dayColor(day: number) {
  return DAY_COLORS[(day - 1) % DAY_COLORS.length]!
}
