/** 영상 분석(한글)과 구글 장소 타입(영문)을 화면용 한글 분류로 맞춘다. */
/**
 * 장소 종류 → 화면에 보일 한글 이름.
 * 값은 대부분 구글 지도(Places)의 영어 코드(primaryType)이고, 일부는 백엔드 분류(ATTRACTION 등)나
 * 영상 분석이 준 한글(관광지)이다. 표에 없으면 끝말 규칙으로 묶고, 그래도 모르면 「기타」.
 */
const CATEGORY_LABELS: Record<string, string> = {
  // 백엔드 분류
  attraction: '명소',
  shopping: '쇼핑',
  관광지: '명소',
  명소: '명소',
  // 먹을 곳
  restaurant: '식당',
  food: '식당',
  meal_takeaway: '식당',
  meal_delivery: '식당',
  food_court: '식당',
  diner: '식당',
  buffet_restaurant: '뷔페',
  fast_food_restaurant: '패스트푸드',
  bar: '술집',
  pub: '술집',
  wine_bar: '술집',
  night_club: '술집',
  bar_and_grill: '술집',
  izakaya_restaurant: '이자카야',
  cafe: '카페',
  coffee_shop: '카페',
  tea_house: '찻집',
  cat_cafe: '카페',
  dog_cafe: '카페',
  bakery: '빵집',
  dessert_shop: '디저트',
  dessert_restaurant: '디저트',
  ice_cream_shop: '디저트',
  confectionery: '디저트',
  donut_shop: '디저트',
  chocolate_shop: '디저트',
  juice_shop: '카페',
  // 볼 곳
  tourist_attraction: '명소',
  point_of_interest: '명소',
  establishment: '명소',
  landmark: '명소',
  historical_landmark: '명소',
  historical_place: '명소',
  monument: '명소',
  cultural_landmark: '명소',
  sculpture: '명소',
  observation_deck: '전망대',
  museum: '박물관',
  history_museum: '박물관',
  art_museum: '미술관',
  art_gallery: '미술관',
  park: '공원',
  national_park: '공원',
  state_park: '공원',
  city_park: '공원',
  garden: '정원',
  botanical_garden: '정원',
  zoo: '동물원',
  aquarium: '아쿠아리움',
  amusement_park: '놀이공원',
  theme_park: '놀이공원',
  water_park: '놀이공원',
  beach: '해변',
  hiking_area: '산책·등산',
  natural_feature: '자연',
  island: '섬',
  mountain_peak: '산',
  lake: '호수',
  river: '강',
  waterfall: '폭포',
  scenic_spot: '명소',
  place_of_worship: '종교 시설',
  church: '종교 시설',
  temple: '사찰',
  buddhist_temple: '사찰',
  hindu_temple: '사원',
  shrine: '신사',
  shinto_shrine: '신사',
  mosque: '종교 시설',
  synagogue: '종교 시설',
  castle: '성',
  palace: '궁',
  plaza: '광장',
  town_square: '광장',
  bridge: '다리',
  tourist_information_center: '관광 안내',
  visitor_center: '관광 안내',
  // 즐길 곳
  movie_theater: '영화관',
  performing_arts_theater: '공연장',
  concert_hall: '공연장',
  event_venue: '공연장',
  stadium: '경기장',
  spa: '스파',
  public_bath: '온천·목욕탕',
  sauna: '온천·목욕탕',
  hot_spring: '온천',
  ski_resort: '스키장',
  golf_course: '골프장',
  bowling_alley: '놀거리',
  karaoke: '노래방',
  casino: '놀거리',
  video_arcade: '놀거리',
  // 잘 곳
  lodging: '숙소',
  hotel: '숙소',
  motel: '숙소',
  hostel: '숙소',
  guest_house: '숙소',
  inn: '숙소',
  resort_hotel: '숙소',
  bed_and_breakfast: '숙소',
  campground: '캠핑장',
  camping_cabin: '캠핑장',
  rv_park: '캠핑장',
  japanese_inn: '료칸',
  // 살 곳
  store: '쇼핑',
  shopping_mall: '쇼핑몰',
  department_store: '백화점',
  market: '시장',
  supermarket: '마트',
  grocery_store: '마트',
  convenience_store: '편의점',
  gift_shop: '기념품점',
  book_store: '서점',
  clothing_store: '옷가게',
  shoe_store: '쇼핑',
  jewelry_store: '쇼핑',
  electronics_store: '쇼핑',
  drugstore: '약국·드럭스토어',
  pharmacy: '약국·드럭스토어',
  liquor_store: '주류 판매점',
  // 교통
  train_station: '기차역',
  subway_station: '지하철역',
  transit_station: '역',
  light_rail_station: '역',
  bus_station: '버스터미널',
  airport: '공항',
  ferry_terminal: '여객 터미널',
  parking: '주차장',
}

/** 정확한 코드가 표에 없을 때: 끝말로 큰 갈래를 정한다 (예: korean_restaurant → 식당) */
const CATEGORY_SUFFIXES: [string, string][] = [
  ['_restaurant', '식당'],
  ['_cafe', '카페'],
  ['_bar', '술집'],
  ['_shop', '쇼핑'],
  ['_store', '쇼핑'],
  ['_market', '시장'],
  ['_museum', '박물관'],
  ['_gallery', '미술관'],
  ['_park', '공원'],
  ['_garden', '정원'],
  ['_temple', '사찰'],
  ['_shrine', '신사'],
  ['_church', '종교 시설'],
  ['_hotel', '숙소'],
  ['_inn', '숙소'],
  ['_station', '역'],
  ['_landmark', '명소'],
  ['_attraction', '명소'],
]

export function categoryLabel(category: string | null | undefined) {
  if (!category) return '기타'
  const raw = category.trim()
  const key = raw.toLowerCase()
  const exact = CATEGORY_LABELS[raw] ?? CATEGORY_LABELS[key]
  if (exact) return exact
  const suffix = CATEGORY_SUFFIXES.find(([end]) => key.endsWith(end))
  if (suffix) return suffix[1]
  // 이미 한글이면 그대로, 영어 코드면 사용자에게 의미가 없으니 「기타」
  return /[가-힣]/.test(raw) ? raw : '기타'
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

/**
 * 분석 진행률을 단계 문구로 바꾼다.
 * 백엔드는 시작 10% → Gemini 분석 끝 60% → 장소 매칭 끝 90% 로만 값을 올려서,
 * 숫자 대신 지금 하는 일을 보여준다. step 은 1~3 (0 이면 아직 대기 중)
 */
export function analysisStage(status: string, progress: number) {
  if (status === 'PENDING' || progress < 10)
    return { step: 0, text: '분석을 준비하고 있어요', hint: null }
  if (progress < 60)
    return { step: 1, text: '영상을 보는 중이에요', hint: '영상 길이에 따라 몇 분 걸릴 수 있어요' }
  if (progress < 90) return { step: 2, text: '장소를 찾는 중이에요', hint: null }
  return { step: 3, text: '저장하는 중이에요', hint: null }
}
