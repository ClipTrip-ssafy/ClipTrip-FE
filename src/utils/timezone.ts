/**
 * 예약은 「가게 현지 날짜·시간」으로 받는다. 가게 전화번호의 국가번호로 시간대를 고르고,
 * 백엔드가 요구하는 OffsetDateTime(예: 2026-12-22T19:00:00+09:00)으로 바꾼다.
 */
const COUNTRY_TIMEZONES: [string, string][] = [
  ['+886', 'Asia/Taipei'],
  ['+852', 'Asia/Hong_Kong'],
  ['+853', 'Asia/Macau'],
  ['+81', 'Asia/Tokyo'],
  ['+82', 'Asia/Seoul'],
  ['+86', 'Asia/Shanghai'],
  ['+84', 'Asia/Ho_Chi_Minh'],
  ['+66', 'Asia/Bangkok'],
  ['+65', 'Asia/Singapore'],
  ['+63', 'Asia/Manila'],
  ['+62', 'Asia/Jakarta'],
  ['+60', 'Asia/Kuala_Lumpur'],
  ['+44', 'Europe/London'],
  ['+33', 'Europe/Paris'],
  ['+39', 'Europe/Rome'],
  ['+34', 'Europe/Madrid'],
  ['+49', 'Europe/Berlin'],
  ['+61', 'Australia/Sydney'],
  ['+1', 'America/New_York'],
]

export function timeZoneForPhone(phone: string) {
  const normalized = phone.replace(/[\s-()]/g, '')
  if (!normalized.startsWith('+')) return 'Asia/Seoul'
  return COUNTRY_TIMEZONES.find(([code]) => normalized.startsWith(code))?.[1] ?? 'Asia/Seoul'
}

function offsetFor(timeZone: string, date: Date) {
  const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((p) => p.type === 'timeZoneName')?.value
  // "GMT+09:00" / "GMT" 형태
  const m = part?.match(/GMT([+-]\d{2}):?(\d{2})?/)
  return m ? `${m[1]}:${m[2] ?? '00'}` : '+00:00'
}

/** 현지 날짜(yyyy-mm-dd)와 시간(hh:mm)을 그 시간대의 OffsetDateTime 문자열로 */
export function toOffsetDateTime(date: string, time: string, timeZone: string) {
  const guess = new Date(`${date}T${time}:00Z`)
  return `${date}T${time}:00${offsetFor(timeZone, guess)}`
}
