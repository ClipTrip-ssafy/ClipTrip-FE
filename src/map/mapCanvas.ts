/**
 * 지도 그리기를 감싸는 얇은 층.
 * VITE_GOOGLE_MAPS_API_KEY 가 있으면 구글맵, 없거나 불러오지 못하면 Leaflet(OpenStreetMap)으로 그린다.
 * 화면(MapView)은 어떤 지도를 쓰는지 몰라도 된다.
 */

export interface MapPin {
  key: string
  lat: number
  lng: number
  label: string
  title: string
  active: boolean
  /** 핀 색 (날짜별 색). 없으면 기본 초록 */
  color?: string
  /** 다른 날을 고른 상태라 흐리게 */
  dim?: boolean
  /** 끌고 있는 장소라 깜빡이게 */
  pulse?: boolean
}

/** [위도, 경도] 목록 */
export type MapPath = [number, number][]

/** 색과 흐림을 정할 수 있는 동선. 그냥 MapPath 를 주면 기본 색 */
export interface RouteLine {
  points: MapPath
  color?: string
  dim?: boolean
}

function toLine(line: MapPath | RouteLine): RouteLine {
  return Array.isArray(line) ? { points: line } : line
}

// 외곽선을 먼저 그려 구간이 겹치더라도 경로 안쪽이 끊겨 보이지 않게 한다.
export function routeStrokes(paths: (MapPath | RouteLine)[]) {
  const lines = paths.map(toLine)
  const active = lines.filter(line => !line.dim)
  return [
    ...lines.filter(line => line.dim).map(line => ({
      points: line.points, color: line.color ?? ROUTE_COLOR, weight: 3, opacity: 0.28, zIndex: 1,
    })),
    ...active.map(line => ({
      points: line.points, color: '#FFFFFF', weight: 7, opacity: 0.92, zIndex: 2,
    })),
    ...active.map(line => ({
      points: line.points, color: line.color ?? ROUTE_COLOR, weight: 4, opacity: 1, zIndex: 3,
    })),
  ]
}

export interface MapCanvas {
  readonly provider: 'google' | 'leaflet'
  /**
   * 핀과 경로를 다시 그린다.
   * fit 이 true 면 핀 전부가, 핀 목록을 주면 그 핀들이 보이게 화면을 맞춘다. false 면 화면을 그대로 둔다
   */
  render(pins: MapPin[], paths: (MapPath | RouteLine)[], fit: boolean | MapPin[]): void
  focus(lat: number, lng: number): void
  /** 지도 상자 크기가 바뀌었을 때 (접었다 펼 때) */
  resize(): void
  destroy(): void
}

export const DEFAULT_CENTER = { lat: 35.6812, lng: 139.7671 }
const ROUTE_COLOR = '#E95120'
export const FIT_PADDING = 60
export const FOCUS_ZOOM = 15

export function pinElement(pin: MapPin): HTMLElement {
  const el = document.createElement('span')
  el.className = ['map-pin', pin.active && 'is-active', pin.dim && 'is-dim', pin.pulse && 'is-pulse']
    .filter(Boolean)
    .join(' ')
  if (pin.color) el.style.setProperty('--pin', pin.color)
  el.textContent = pin.label
  el.title = pin.title
  return el
}

export function fitTargets(pins: MapPin[], fit: boolean | MapPin[]) {
  if (fit === false) return []
  return fit === true ? pins : fit
}

export interface MapPlace {
  key: string
  googlePlaceId: string
  name: string
  category: string | null
  address: string | null
  lat: number
  lng: number
}

export interface CanvasOptions {
  onPlaceClick?: (place: MapPlace) => void
  /** 작은 지도: 확대/축소 버튼을 숨기고 가장자리 여백을 줄인다 */
  compact?: boolean
  /** Leaflet에서 연속 선택 시 이전 확대 동작과 겹치지 않도록 한다. */
  instantZoom?: boolean
}

export function fitPadding(opts: CanvasOptions) {
  return opts.compact ? 22 : FIT_PADDING
}

export async function createMapCanvas(
  el: HTMLElement,
  onPinClick: (key: string) => void,
  opts: CanvasOptions = {},
): Promise<MapCanvas> {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined
  if (key) {
    try {
      const { createGoogleCanvas } = await import('./googleCanvas')
      return await createGoogleCanvas(el, key, onPinClick, opts)
    } catch (e) {
      console.warn('구글맵을 불러오지 못해 OpenStreetMap 으로 표시합니다.', e)
    }
  }
  const { createLeafletCanvas } = await import('./leafletCanvas')
  return createLeafletCanvas(el, onPinClick, opts)
}
