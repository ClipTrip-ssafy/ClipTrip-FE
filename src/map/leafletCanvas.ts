import L from 'leaflet'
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

/** 구글맵 키가 없을 때 쓰는 무료 지도(OpenStreetMap). 개발용 */
export function createLeafletCanvas(
  el: HTMLElement,
  onPinClick: (key: string) => void,
  opts: CanvasOptions = {},
): MapCanvas {
  const map = L.map(el, { zoomControl: false }).setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], 11)
  if (!opts.compact) L.control.zoom({ position: 'topright' }).addTo(map)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map)
  const zoomOptions = opts.instantZoom ? { animate: false } : {}
  const layer = L.layerGroup().addTo(map)

  return {
    provider: 'leaflet',

    render(pins: MapPin[], paths: (MapPath | RouteLine)[], fit: boolean | MapPin[]) {
      layer.clearLayers()
      routeStrokes(paths).forEach(({ points, color, weight, opacity }) => {
        L.polyline(points, { color, weight, opacity, interactive: false }).addTo(layer)
      })
      pins.forEach((pin) => {
        const icon = L.divIcon({ className: '', html: pinElement(pin), iconSize: [30, 30], iconAnchor: [15, 15] })
        L.marker([pin.lat, pin.lng], { icon, title: pin.title, zIndexOffset: pin.active || pin.pulse ? 1000 : pin.dim ? -500 : 0 })
          .on('click', () => onPinClick(pin.key))
          .addTo(layer)
      })
      const targets = fitTargets(pins, fit)
      if (targets.length) {
        const bounds = L.latLngBounds(targets.map((p) => [p.lat, p.lng] as [number, number]))
        map.fitBounds(bounds, { padding: [fitPadding(opts), fitPadding(opts)], maxZoom: FOCUS_ZOOM, ...zoomOptions })
      }
    },

    focus(lat: number, lng: number) {
      map.setView([lat, lng], Math.max(map.getZoom(), FOCUS_ZOOM), zoomOptions)
    },

    resize() {
      map.invalidateSize()
    },

    destroy() {
      map.remove()
    },
  }
}
