import { http } from './client'
import type {
  ApiResponse,
  BookmarkFolder,
  BookmarkPlace,
  CursorPage,
  Me,
  PlaceCategory,
  PlaceDetail,
  PlaceRef,
  PlaceSearchItem,
  ReservationBody,
  ReservationDetail,
  ReservationSummary,
  ReservationResponse,
  RouteResponse,
  TripCreateBody,
  TripDetail,
  TripSummary,
  VideoAnalysisCreated,
  VideoAnalysisDetail,
  VideoAnalysisStatus,
  VideoAnalysisSummary,
} from './types'

const unwrap = <T>(p: Promise<{ data: ApiResponse<T> }>) => p.then((r) => r.data.data)

export const meApi = {
  get: () => unwrap<Me>(http.get('/me')),
}

export const videoAnalysisApi = {
  create: (url: string) => unwrap<VideoAnalysisCreated>(http.post('/video-analyses', { url })),
  list: (params: { status?: VideoAnalysisStatus; cursor?: string | null; size?: number } = {}) =>
    unwrap<CursorPage<VideoAnalysisSummary>>(
      http.get('/video-analyses', { params: { ...params, cursor: params.cursor ?? undefined } }),
    ),
  get: (analysisId: string) => unwrap<VideoAnalysisDetail>(http.get(`/video-analyses/${analysisId}`)),
}

export const placeApi = {
  search: (params: {
    query: string
    region?: string
    category?: PlaceCategory
    lat?: number
    lng?: number
    radius?: number
    cursor?: string | null
    size?: number
  }) =>
    unwrap<CursorPage<PlaceSearchItem>>(
      http.get('/places', { params: { ...params, cursor: params.cursor ?? undefined } }),
    ),
  get: (googlePlaceId: string) => unwrap<PlaceDetail>(http.get(`/places/${googlePlaceId}`)),
}

export const bookmarkApi = {
  listFolders: (cursor?: string | null) =>
    unwrap<CursorPage<BookmarkFolder>>(
      http.get('/bookmarks', { params: { cursor: cursor ?? undefined, size: 50 } }),
    ),
  createFolder: (name: string) => unwrap<BookmarkFolder>(http.post('/bookmarks', { name })),
  renameFolder: (bookmarkId: string, name: string) =>
    unwrap<BookmarkFolder>(http.patch(`/bookmarks/${bookmarkId}`, { name })),
  deleteFolder: (bookmarkId: string) => http.delete(`/bookmarks/${bookmarkId}`),
  listPlaces: (bookmarkId: string, cursor?: string | null) =>
    unwrap<CursorPage<BookmarkPlace>>(
      http.get(`/bookmarks/${bookmarkId}/places`, { params: { cursor: cursor ?? undefined, size: 50 } }),
    ),
  addPlace: (bookmarkId: string, ref: PlaceRef) =>
    unwrap<BookmarkPlace>(http.post(`/bookmarks/${bookmarkId}/places`, ref)),
  removePlace: (bookmarkId: string, placeId: string) =>
    http.delete(`/bookmarks/${bookmarkId}/places/${placeId}`),
}

function notifyTripsChanged<T>(value: T) {
  window.dispatchEvent(new Event('cliptrip:trips-changed'))
  return value
}

export const tripApi = {
  list: (cursor?: string | null) =>
    unwrap<CursorPage<TripSummary>>(http.get('/trips', { params: { cursor: cursor ?? undefined, size: 50 } })),
  create: (body: TripCreateBody) => unwrap<TripDetail>(http.post('/trips', body)).then(notifyTripsChanged),
  get: (tripId: string) => unwrap<TripDetail>(http.get(`/trips/${tripId}`)),
  update: (tripId: string, body: Partial<Pick<TripSummary, 'title' | 'startDate' | 'endDate'>>) =>
    unwrap<TripDetail>(http.patch(`/trips/${tripId}`, body)).then(notifyTripsChanged),
  remove: (tripId: string) => http.delete(`/trips/${tripId}`).then(notifyTripsChanged),
  addPlace: (tripId: string, body: PlaceRef & { day: number }) =>
    unwrap<TripDetail>(http.post(`/trips/${tripId}/places`, body)),
  reorder: (tripId: string, days: { day: number; tripPlaceIds: number[] }[]) =>
    unwrap<TripDetail>(http.put(`/trips/${tripId}/places`, { days })),
  removePlace: (tripId: string, tripPlaceId: string) =>
    http.delete(`/trips/${tripId}/places/${tripPlaceId}`),
}

export const routeApi = {
  get: (placeIds: number[]) => unwrap<RouteResponse>(http.post('/routes', { placeIds })),
}

export const reservationApi = {
  list: (cursor?: string | null) =>
    unwrap<CursorPage<ReservationSummary>>(http.get('/reservations', { params: { cursor } })),
  detail: (id: string) => unwrap<ReservationDetail>(http.get(`/reservations/${id}`)),
  action: (id: string, action: 'cancel' | 'reschedule' | 'retry', key: string,
    body?: { newVisitAt?: string; newPartySize?: number }) =>
    unwrap<ReservationResponse>(http.post(`/reservations/${id}/${action}`, body, {
      headers: { 'Idempotency-Key': key },
    })),
  create: (body: ReservationBody, idempotencyKey: string) =>
    unwrap<ReservationResponse>(
      http.post('/reservations', body, { headers: { 'Idempotency-Key': idempotencyKey } }),
    ),
}
