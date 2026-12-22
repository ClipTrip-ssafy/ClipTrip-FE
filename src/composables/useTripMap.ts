import { onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'
import { routeApi } from '../api/endpoints'
import type { TripPlace } from '../api/types'
import { createMapCanvas, type MapCanvas, type MapPlace, type MapPath, type MapPin, type RouteLine } from '../map/mapCanvas'
import { dayColor } from '../utils/dayColors'

export interface BoardDay {
  day: number
  date: string
  places: TripPlace[]
}

interface DayRoute {
  pathType?: string
  /** 이 동선을 계산한 장소 순서. 순서가 바뀌면 다시 계산한다 */
  key: string
  /** 미터. 계산 중이면 undefined, 계산 실패면 null */
  distance: number | null | undefined
  paths: MapPath[]
}

type Located = TripPlace & { latitude: number; longitude: number }

const located = (p: TripPlace): p is Located => p.latitude != null && p.longitude != null

/**
 * 일정 상세 옆 지도.
 * 날짜별 색으로 핀과 동선을 그리고, 순서가 바뀐 날만 경로 API 로 동선과 거리를 다시 계산한다.
 */
export function useTripMap(opts: {
  board: Ref<BoardDay[]>
  /** null 이면 전체, 숫자면 그날만 진하게 */
  selectedDay: Ref<number | null>
  hoverKey: Ref<string | null>
  dragKey: Ref<string | null>
  onPinClick: (tripPlaceId: string) => void
  onPlaceClick: (place: MapPlace) => void
}) {
  const { board, selectedDay, hoverKey, dragKey } = opts
  const mapEl = ref<HTMLElement | null>(null)
  const canvas = shallowRef<MapCanvas | null>(null)
  const routes = ref<Record<number, DayRoute>>({})

  // 같은 장소 순서는 다시 부르지 않는다 (옮겼다가 되돌려도 그대로 재사용)
  const cache = new Map<string, Promise<{ pathType: string; distance: number; paths: MapPath[] } | null>>()
  let fitted = false
  let unmounted = false

  function routeKey(d: BoardDay) {
    return d.places.filter(located).map((p) => p.placeId).join('>')
  }

  function fetchRoute(key: string, stops: Located[]) {
    let hit = cache.get(key)
    if (!hit) {
      hit = routeApi
        .get(stops.map((p) => Number(p.placeId)))
        .then((r) => ({ pathType: r.pathType, distance: r.totalDistanceMeters, paths: r.legs.map((leg) => leg.path) }))
        .catch(() => {
          cache.delete(key)
          return null
        })
      cache.set(key, hit)
    }
    return hit
  }

  async function refreshRoutes() {
    const next: Record<number, DayRoute> = {}
    const jobs: Promise<void>[] = []
    for (const d of board.value) {
      const key = routeKey(d)
      const prev = routes.value[d.day]
      if (prev && prev.key === key) {
        next[d.day] = prev
        continue
      }
      const stops = d.places.filter(located)
      if (stops.length < 2) {
        next[d.day] = { key, distance: stops.length ? 0 : null, paths: [] }
        continue
      }
      next[d.day] = { key, distance: undefined, paths: [] }
      jobs.push(
        fetchRoute(key, stops).then((r) => {
          const cur = routes.value[d.day]
          if (unmounted || !cur || cur.key !== key) return
          routes.value = {
            ...routes.value,
            [d.day]: r ? { key, ...r } : { ...cur, distance: null },
          }
          draw(false)
        }),
      )
    }
    routes.value = next
    draw(false)
    await Promise.all(jobs)
  }

  function pins(): MapPin[] {
    return board.value.flatMap((d) =>
      d.places.flatMap((p, i) =>
        located(p)
          ? [
              {
                key: p.tripPlaceId,
                lat: p.latitude,
                lng: p.longitude,
                label: String(i + 1),
                title: `${d.day}일차 ${i + 1}. ${p.name}`,
                color: dayColor(d.day),
                dim: selectedDay.value !== null && d.day !== selectedDay.value,
                active: hoverKey.value === p.tripPlaceId,
                pulse: dragKey.value === p.tripPlaceId,
              },
            ]
          : [],
      ),
    )
  }

  function lines(): RouteLine[] {
    return board.value.flatMap((d) =>
      (routes.value[d.day]?.paths ?? []).map((points) => ({
        points,
        dim: selectedDay.value !== null && d.day !== selectedDay.value,
      })),
    )
  }

  /** fit: 고른 날(없으면 전체)이 다 보이게 화면을 맞출지 */
  function draw(fit: boolean) {
    const c = canvas.value
    if (!c) return
    const all = pins()
    const target = selectedDay.value === null ? all : all.filter((p) => !p.dim)
    c.render(all, lines(), fit && target.length ? target : false)
  }

  watch(mapEl, async (el) => {
    if (!el || canvas.value) return
    const c = await createMapCanvas(el, opts.onPinClick, { onPlaceClick: opts.onPlaceClick })
    if (unmounted) return c.destroy()
    canvas.value = c
    fitted = pins().length > 0
    draw(true)
  })

  // 장소가 옮겨지면 다시 그리고, 바뀐 날만 동선을 다시 계산한다
  watch(
    board,
    () => {
      if (!fitted && canvas.value && pins().length) {
        fitted = true
        draw(true)
      }
      refreshRoutes()
    },
    { deep: true, immediate: true },
  )
  watch(selectedDay, () => draw(true))
  watch([hoverKey, dragKey], () => draw(false))

  onBeforeUnmount(() => {
    unmounted = true
    canvas.value?.destroy()
  })

  function distanceOf(day: number) {
    return routes.value[day]?.distance
  }

  return {
    mapEl,
    distanceOf,
    pathTypeOf: (day: number) => routes.value[day]?.pathType,
    resize: () => canvas.value?.resize(),
    focus: (p: TripPlace) => located(p) && canvas.value?.focus(p.latitude, p.longitude),
  }
}
