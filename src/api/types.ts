// 백엔드(ClipTrip-BE) DTO와 1:1로 맞춘 타입. ID는 모두 문자열로 내려온다.

export interface ApiResponse<T> {
  data: T
}

export interface ApiErrorBody {
  error?: { code: string; message: string }
}

export interface CursorPage<T> {
  items: T[]
  nextCursor: string | null
}

/* 인증 */
export interface CsrfResponse {
  headerName: string
  token: string
}

export interface TokenResponse {
  accessToken: string
  expiresIn: number
}

export interface Me {
  userId: string
  nickname: string
  profileImageUrl: string | null
  settings: { notificationEnabled: boolean }
}

/* 영상 분석 */
export type VideoAnalysisStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'

export interface VideoAnalysisCreated {
  analysisId: string
  status: VideoAnalysisStatus
  progress: number
}

export interface VideoAnalysisSummary {
  analysisId: string
  status: VideoAnalysisStatus
  progress: number
  videoUrl: string
  title: string | null
  thumbnailUrl: string | null
  placeCount: number
  createdAt: string
  completedAt: string | null
}

export interface VideoAnalysisPlace {
  analysisPlaceId: string
  placeId: string | null
  googlePlaceId: string | null
  name: string
  extractedName: string
  category: string | null
  description: string | null
  appearStartSec: number | null
  appearEndSec: number | null
  address: string | null
  latitude: number | null
  longitude: number | null
  phone: string | null
}

export interface VideoAnalysisDetail {
  analysisId: string
  status: VideoAnalysisStatus
  progress: number
  videoUrl: string
  youtubeVideoId: string | null
  title: string | null
  thumbnailUrl: string | null
  summary: string | null
  failureReason: string | null
  createdAt: string
  completedAt: string | null
  places: VideoAnalysisPlace[]
}

/* 장소 */
export type PlaceCategory = 'RESTAURANT' | 'CAFE' | 'ATTRACTION' | 'LODGING' | 'SHOPPING'

export interface PlaceSearchItem {
  googlePlaceId: string
  name: string
  category: string | null
  address: string | null
  latitude: number
  longitude: number
}

export interface PlaceDetail {
  placeId: string
  googlePlaceId: string
  name: string
  category: string | null
  address: string | null
  phone: string | null
  latitude: number
  longitude: number
  googleMapsUrl: string
  bookmarkIds: string[]
}

/* 북마크 */
export interface BookmarkFolder {
  bookmarkId: string
  name: string
  placeCount: number
  createdAt: string
  updatedAt: string
}

export interface BookmarkPlace {
  placeId: string
  googlePlaceId: string
  name: string
  category: string | null
  address: string | null
  phone: string | null
  latitude: number | null
  longitude: number | null
  savedAt: string
}

/** 북마크·일정에 장소를 넣을 때: 분석 결과 장소 또는 구글 장소 중 하나 */
export interface PlaceRef {
  analysisPlaceId?: number
  googlePlaceId?: string
}

/* 여행 일정 */
export interface TripSummary {
  tripId: string
  title: string
  startDate: string
  endDate: string
  dayCount: number
  placeCount: number
  createdAt: string
  updatedAt: string
}

export interface TripPlace {
  tripPlaceId: string
  placeId: string
  googlePlaceId: string
  visitOrder: number
  name: string
  category: string | null
  address: string | null
  phone: string | null
  latitude: number | null
  longitude: number | null
}

export interface TripDay {
  day: number
  date: string
  places: TripPlace[]
}

export interface TripDetail extends Omit<TripSummary, never> {
  days: TripDay[]
}

export interface TripCreateBody {
  title: string
  startDate: string
  endDate: string
  places?: (PlaceRef & { day: number })[]
}

/* 경로 */
export interface RouteLeg {
  fromPlaceId: string
  toPlaceId: string
  distanceMeters: number
  path: [number, number][]
}

export interface RouteResponse {
  pathType: string
  totalDistanceMeters: number
  legs: RouteLeg[]
}

/* 전화 예약 */
export type ReservationStatus =
  | 'DISPATCH_UNKNOWN'
  | 'UNDETERMINED'
  | 'RESCHEDULE_REQUESTED'
  | 'RESCHEDULE_UNDETERMINED'
  | 'CANCELLATION_UNDETERMINED'
  | 'REQUESTED'
  | 'CONFIRMED'
  | 'NOT_CONFIRMED'
  | 'FAILED'
  | 'CANCELLATION_REQUESTED'
  | 'CANCELLED'

export interface ReservationBody {
  venueName: string
  phoneNumber: string
  partySize: number
  visitAt: string
  timeZone: string
  callLanguage: 'ko' | 'en' | 'ja' | 'zh'
  tripId?: string
  reservationPhoneNumber?: string
  shareReservationPhoneNumber?: boolean
  reservationName: string
  requests?: string
}

export interface ReservationResponse {
  reservationId: string
  status: ReservationStatus
  callId: string | null
}

export interface ReservationSummary extends Pick<ReservationBody, 'venueName' | 'visitAt' | 'partySize' | 'timeZone'> {
  reservationId: string
  status: ReservationStatus
}

export interface ReservationCall {
  callId: string
  callType: 'BOOKING' | 'CANCELLATION' | 'RESCHEDULE'
  status: 'PENDING' | 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED'
  analysisStatus: string | null
  failureCode: string | null
  failureMessage: string | null
  summary: string | null
  transcript: { role: string; text: string; translationKo?: string; translationPending?: boolean }[]
}

export interface ReservationDetail extends ReservationSummary {
  calls: ReservationCall[]
  autoRetryAt: string | null
}

export interface CallUpdate {
  reservationId: string
  reservationStatus: ReservationStatus
  call: ReservationCall
}
