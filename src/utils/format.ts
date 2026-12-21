/** 영상 분석(한글)과 구글 장소 타입(영문)을 화면용 한글 분류로 맞춘다. */
const CATEGORY_LABELS: Record<string, string> = {
  restaurant: '식당',
  food: '식당',
  meal_takeaway: '식당',
  bar: '식당',
  cafe: '카페',
  coffee_shop: '카페',
  bakery: '카페',
  tourist_attraction: '명소',
  museum: '명소',
  park: '명소',
  place_of_worship: '명소',
  shrine: '명소',
  temple: '명소',
  lodging: '숙소',
  hotel: '숙소',
  store: '쇼핑',
  shopping_mall: '쇼핑',
  market: '쇼핑',
  관광지: '명소',
}

export function categoryLabel(category: string | null | undefined) {
  if (!category) return '기타'
  return CATEGORY_LABELS[category] ?? CATEGORY_LABELS[category.toLowerCase()] ?? category
}

export function formatDate(value: string | null | undefined) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

export function formatRange(start: string, end: string) {
  return start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`
}

export function formatDistance(meters: number) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${meters}m`
}

export function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function isYoutubeUrl(value: string) {
  try {
    const url = new URL(value.trim())
    return /(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(url.hostname)
  } catch {
    return false
  }
}
