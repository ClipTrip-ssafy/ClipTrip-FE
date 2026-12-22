/// <reference types="google.maps" />
import { importLibrary, setOptions } from '@googlemaps/js-api-loader'
import {
  DEFAULT_CENTER,
  fitPadding,
  type CanvasOptions,
  FOCUS_ZOOM,
  fitTargets,
  pinElement,
  routeStrokes,
  type MapCanvas,
  type MapPath,
  type MapPin,
  type RouteLine,
} from './mapCanvas'

let configured = false

export async function createGoogleCanvas(
  el: HTMLElement,
  apiKey: string,
  onPinClick: (key: string) => void,
  opts: CanvasOptions = {},
): Promise<MapCanvas> {
  if (!configured) {
    setOptions({ key: apiKey, v: 'weekly', language: 'ko', region: 'KR' })
    configured = true
  }
  const [{ Map, Polyline }, { AdvancedMarkerElement }, { LatLngBounds, ControlPosition }] = await Promise.all([
    importLibrary('maps'),
    importLibrary('marker'),
    importLibrary('core'),
  ])

  const map = new Map(el, {
    center: DEFAULT_CENTER,
    zoom: 11,
    // 번호 핀(AdvancedMarker)을 쓰려면 지도 ID 가 필요하다. 없으면 구글이 주는 데모 ID 를 쓴다
    mapId: (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined) || 'DEMO_MAP_ID',
    clickableIcons: !!opts.onPlaceClick,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
    zoomControlOptions: { position: ControlPosition.RIGHT_TOP },
    cameraControlOptions: { position: ControlPosition.RIGHT_TOP },
    ...(opts.compact ? { disableDefaultUI: true, keyboardShortcuts: false } : {}),
  })

  if (opts.onPlaceClick) {
    map.addListener('click', (event: google.maps.MapMouseEvent | google.maps.IconMouseEvent) => {
      if (!('placeId' in event) || !event.placeId || !event.latLng) return
      event.stop()
      opts.onPlaceClick?.({
        key: 'poi:' + event.placeId, googlePlaceId: event.placeId,
        name: '', category: null, address: null, ...event.latLng.toJSON(),
      })
    })
  }

  let markers: google.maps.marker.AdvancedMarkerElement[] = []
  let lines: google.maps.Polyline[] = []

  function clear() {
    markers.forEach((m) => (m.map = null))
    lines.forEach((l) => l.setMap(null))
    markers = []
    lines = []
  }

  return {
    provider: 'google',

    render(pins: MapPin[], paths: (MapPath | RouteLine)[], fit: boolean | MapPin[]) {
      clear()
      lines = routeStrokes(paths).map(
        (line) =>
          new Polyline({
            map,
            path: line.points.map(([lat, lng]) => ({ lat, lng })),
            strokeColor: line.color,
            strokeOpacity: line.opacity,
            strokeWeight: line.weight,
            zIndex: line.zIndex,
            clickable: false,
          }),
      )
      markers = pins.map((pin) => {
        const marker = new AdvancedMarkerElement({
          map,
          position: { lat: pin.lat, lng: pin.lng },
          content: pinElement(pin),
          title: pin.title,
          zIndex: pin.active || pin.pulse ? 10 : pin.dim ? 0 : 1,
          gmpClickable: true,
        })
        marker.addListener('gmp-click', () => onPinClick(pin.key))
        return marker
      })

      const targets = fitTargets(pins, fit)
      if (targets.length) {
        const bounds = new LatLngBounds()
        targets.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }))
        map.fitBounds(bounds, fitPadding(opts))
        // 핀이 하나뿐이면 너무 확대되므로 상한을 둔다
        google.maps.event.addListenerOnce(map, 'idle', () => {
          if ((map.getZoom() ?? 0) > FOCUS_ZOOM) map.setZoom(FOCUS_ZOOM)
        })
      }
    },

    focus(lat: number, lng: number) {
      map.panTo({ lat, lng })
      if ((map.getZoom() ?? 0) < FOCUS_ZOOM) map.setZoom(FOCUS_ZOOM)
    },

    resize() {
      // 구글맵은 상자 크기 변화를 스스로 감지한다
    },

    destroy() {
      clear()
      google.maps.event.clearInstanceListeners(map)
    },
  }
}
