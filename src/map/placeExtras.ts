/// <reference types="google.maps" />
import { importLibrary } from '@googlemaps/js-api-loader'

/**
 * 백엔드가 주지 않는 장소 정보(사진, 평점, 영업시간, 웹사이트)를 구글 Places 에서 바로 가져온다.
 * 구글맵 키가 없거나, 키에 Places API(New)가 허용되지 않았으면 null 을 돌려주고 화면은 기본 정보만 보여준다.
 */
export interface PlaceExtras {
  photoUrl: string | null
  photoAuthor: string | null
  rating: number | null
  ratingCount: number | null
  openNow: boolean | null
  todayHours: string | null
  website: string | null
  summary: string | null
}

const cache = new Map<string, Promise<PlaceExtras | null>>()

export function hasPlacesSupport() {
  return !!import.meta.env.VITE_GOOGLE_MAPS_API_KEY
}

export function fetchPlaceExtras(googlePlaceId: string): Promise<PlaceExtras | null> {
  if (!hasPlacesSupport()) return Promise.resolve(null)
  let hit = cache.get(googlePlaceId)
  if (!hit) {
    hit = load(googlePlaceId).catch((e) => {
      console.warn('구글 장소 정보를 가져오지 못했어요.', e)
      cache.delete(googlePlaceId)
      return null
    })
    cache.set(googlePlaceId, hit)
  }
  return hit
}

async function load(id: string): Promise<PlaceExtras> {
  const { Place } = await importLibrary('places')
  const place = new Place({ id, requestedLanguage: 'ko' })
  await place.fetchFields({
    fields: ['photos', 'rating', 'userRatingCount', 'regularOpeningHours', 'websiteURI', 'editorialSummary', 'utcOffsetMinutes'],
  })

  const photo = place.photos?.[0]
  const openNow = isOpenNow(place.regularOpeningHours, place.utcOffsetMinutes)

  return {
    photoUrl: photo ? photo.getURI({ maxWidth: 640, maxHeight: 360 }) : null,
    photoAuthor: photo?.authorAttributions?.[0]?.displayName ?? null,
    rating: place.rating ?? null,
    ratingCount: place.userRatingCount ?? null,
    openNow,
    todayHours: todayHours(place.regularOpeningHours?.weekdayDescriptions, place.utcOffsetMinutes),
    website: place.websiteURI ?? null,
    summary: place.editorialSummary ?? null,
  }
}

/**
 * 지금 영업 중인지 장소 현지 시각으로 계산한다.
 * (Place.isOpen() 은 아직 베타 채널에서만 돼서 직접 계산)
 */
function isOpenNow(hours: google.maps.places.OpeningHours | null | undefined, utcOffset: number | null | undefined) {
  if (!hours?.periods?.length || utcOffset == null) return null
  const WEEK = 7 * 1440
  const local = new Date(Date.now() + utcOffset * 60_000)
  const now = local.getUTCDay() * 1440 + local.getUTCHours() * 60 + local.getUTCMinutes()
  return hours.periods.some(({ open, close }) => {
    if (!close) return true // 24시간 영업
    const start = open.day * 1440 + open.hour * 60 + open.minute
    let end = close.day * 1440 + close.hour * 60 + close.minute
    if (end <= start) end += WEEK
    return (now >= start && now < end) || (now + WEEK >= start && now + WEEK < end)
  })
}

/** weekdayDescriptions 는 월요일부터 시작한다 ("월요일: 오전 9:00~오후 6:00") */
function todayHours(lines: string[] | undefined, utcOffset: number | null | undefined) {
  if (!lines?.length) return null
  // 장소 현지 기준 '오늘' (시차가 있으면 내 날짜와 다를 수 있다)
  const day = utcOffset == null ? new Date().getDay() : new Date(Date.now() + utcOffset * 60_000).getUTCDay()
  const mondayFirst = (day + 6) % 7
  const line = lines[mondayFirst]
  return line ? line.replace(/^[^:]+:\s*/, '') : null
}
