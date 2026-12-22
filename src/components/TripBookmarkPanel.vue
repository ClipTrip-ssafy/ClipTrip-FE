<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { errorMessage } from '../api/client'
import { bookmarkApi, placeApi } from '../api/endpoints'
import type { BookmarkFolder, BookmarkPlace, PlaceSearchItem, TripPlace } from '../api/types'
import type { BoardDay } from '../composables/useTripMap'
import { dayColor } from '../utils/dayColors'
import { categoryLabel } from '../utils/format'
import { DEFAULT_CENTER, createMapCanvas, type MapCanvas, type MapPlace, type MapPin } from '../map/mapCanvas'
import SegmentedTabs from './SegmentedTabs.vue'

/** 일정에 넣을 장소 (북마크든 검색 결과든 구글 장소 id 로 넣는다) */
export interface AddTarget {
  googlePlaceId: string
  name: string
}

/**
 * 일정 상세에서 장소를 바로 꺼내 넣는 패널. 「북마크」에서 고르거나 「검색」으로 찾는다.
 * 장소 옆 「+」를 누르면 고른 날짜의 맨 뒤에 들어간다.
 * 이미 일정에 있는 장소는 「N일차에 있음」으로 흐리게 보여 중복으로 넣지 않게 한다.
 */
const props = defineProps<{
  board: BoardDay[]
  dayCount: number
  /** 넣을 날짜 (v-model) */
  day: number
  /** googlePlaceId → 그 장소가 들어 있는 날짜들 */
  inTrip: Map<string, number[]>
  /** 추가 중인 googlePlaceId (버튼을 잠근다) */
  adding: string | null
  /** 검색할 때 이 근처를 먼저 보여준다 (일정에 있는 장소 위치) */
  near?: { lat: number; lng: number } | null
}>()
const emit = defineEmits<{ 'update:day': [day: number]; add: [target: AddTarget]; detail: [place: MapPlace] }>()

const showTrip = defineModel<boolean>('showTrip', { required: true })
const mode = ref<'bookmarks' | 'search'>('bookmarks')
const modes = [
  { value: 'bookmarks' as const, label: '북마크' },
  { value: 'search' as const, label: '장소 검색' },
]

/* ---------- 검색 ---------- */
const searchText = ref('')
const searched = ref('')
const results = ref<PlaceSearchItem[]>([])
const searching = ref(false)
const searchError = ref<string | null>(null)

async function search() {
  const q = searchText.value.trim()
  if (!q || searching.value) return
  results.value = []
  searching.value = true
  searchError.value = null
  try {
    const near = props.near
    results.value = (
      await placeApi.search({
        query: q,
        size: 20,
        ...(near ? { lat: near.lat, lng: near.lng, radius: 30000 } : {}),
      })
    ).items
    searched.value = q
  } catch (e) {
    searchError.value = errorMessage(e, '장소를 찾지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  } finally {
    searching.value = false
  }
}

const folders = ref<BookmarkFolder[]>([])
const folderId = ref<string | null>(null)
const places = ref<BookmarkPlace[]>([])
const query = ref('')
const loadingFolders = ref(false)
const loadingPlaces = ref(false)
const error = ref<string | null>(null)

async function loadFolders() {
  loadingFolders.value = true
  error.value = null
  try {
    const list: BookmarkFolder[] = []
    let cursor: string | null = null
    do {
      const page = await bookmarkApi.listFolders(cursor)
      list.push(...page.items)
      cursor = page.nextCursor
    } while (cursor)
    folders.value = list
    // 장소가 있는 첫 폴더를 먼저 연다
    folderId.value = (list.find((f) => f.placeCount > 0) ?? list[0])?.bookmarkId ?? null
  } catch (e) {
    error.value = errorMessage(e, '북마크를 불러오지 못했어요.')
  } finally {
    loadingFolders.value = false
  }
}

let seq = 0
watch(folderId, async (id) => {
  places.value = []
  query.value = ''
  if (!id) return
  const mine = ++seq
  loadingPlaces.value = true
  error.value = null
  try {
    const list: BookmarkPlace[] = []
    let cursor: string | null = null
    do {
      const page = await bookmarkApi.listPlaces(id, cursor)
      list.push(...page.items)
      cursor = page.nextCursor
    } while (cursor)
    if (mine === seq) places.value = list
  } catch (e) {
    if (mine === seq) error.value = errorMessage(e, '폴더의 장소를 불러오지 못했어요.')
  } finally {
    if (mine === seq) loadingPlaces.value = false
  }
})

onMounted(loadFolders)

const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return places.value
  return places.value.filter((p) => `${p.name} ${p.address ?? ''}`.toLowerCase().includes(q))
})

const visible = computed(() => {
  if (mode.value === 'search') return searchError.value || searching.value ? [] : results.value
  return error.value || loadingPlaces.value || loadingFolders.value ? [] : shown.value
})

type Place = BookmarkPlace | PlaceSearchItem | TripPlace
function located(p: Place): p is Place & { latitude: number; longitude: number } {
  return p.latitude != null && p.longitude != null && Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180
}

const resultPins = computed<MapPin[]>(() => visible.value.flatMap((p, index) => located(p) ? [{
  key: p.googlePlaceId, title: p.name, label: String(index + 1),
  lat: p.latitude, lng: p.longitude, active: false,
}] : []))
// A place may occur on several days and in the current results. Keep a single clickable pin.
const tripPins = computed(() => {
  const markers = new Map<string, MapPin>()
  for (const { day, places } of props.board) {
    for (const p of places) {
      if (!located(p) || markers.has(p.googlePlaceId)) continue
      markers.set(p.googlePlaceId, {
        key: p.googlePlaceId, title: `${p.name} · ${inTripText(p)}`,
        label: `D${day}`, color: dayColor(day),
        lat: p.latitude, lng: p.longitude, active: false,
      })
    }
  }
  return markers
})

const pins = computed(() => {
  if (!showTrip.value) return resultPins.value
  const merged = new Map(resultPins.value.map(pin => [pin.key, pin]))
  for (const [key, marker] of tripPins.value) merged.set(key, marker)
  return [...merged.values()]
})
const selected = ref('')
const selectedTitle = computed(() => pins.value.find(pin => pin.key === selected.value)?.title)
const listEl = ref<HTMLUListElement>()
const mapEl = ref<HTMLDivElement>()
const mapError = ref(false)
let canvas: MapCanvas | undefined
let observer: ResizeObserver | undefined
let initializing = false
let disposed = false

function draw() {
  if (!canvas) return
  if (!pins.value.length) {
    canvas.render([], [], false)
    const center = props.near ?? DEFAULT_CENTER
    canvas.focus(center.lat, center.lng)
    return
  }
  const active = pins.value.find(pin => pin.key === selected.value)
  canvas.render(pins.value.map(pin => ({ ...pin, active: pin === active })), [], !active)
  if (active) canvas.focus(active.lat, active.lng)
}

function resetView() {
  selected.value = ''
  draw()
}

function selectPlace(key: string) {
  selected.value = key
  draw()
  const index = visible.value.findIndex(place => place.googlePlaceId === key)
  listEl.value?.children[index]?.scrollIntoView({ block: 'nearest' })
  mapEl.value?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

watch(() => props.near, () => {
  if (!pins.value.length) draw()
})

watch(visible, () => listEl.value?.scrollTo({ top: 0 }), { flush: 'post' })

watch([mapEl, pins, showTrip], async ([el, markers, enabled], [, , wasEnabled]) => {
  // Toggling the overlay must not refit, pan, or zoom the map.
  if (canvas && enabled !== wasEnabled) {
    if (!markers.some(pin => pin.key === selected.value)) selected.value = ''
    canvas.render(markers.map(pin => ({ ...pin, active: pin.key === selected.value })), [], false)
    return
  }
  selected.value = ''
  if (!el || initializing) return
  mapError.value = false
  if (!canvas) {
    initializing = true
    try {
      const map = await createMapCanvas(el, key => {
        selectPlace(key)
        const pin = pins.value.find(p => p.key === key)
        const place = visible.value.find(p => p.googlePlaceId === key)
          ?? props.board.flatMap(day => day.places).find(p => p.googlePlaceId === key)
        if (pin && place) emit('detail', {
          key, googlePlaceId: key, name: place.name, category: place.category,
          address: place.address, lat: pin.lat, lng: pin.lng,
        })
      }, {
        compact: true,
        instantZoom: true,
        onPlaceClick: place => emit('detail', place),
      })
      if (disposed) return map.destroy()
      canvas = map
      observer = new ResizeObserver(() => {
        if (!el.clientWidth || !el.clientHeight) return
        map.resize()
        draw()
      })
      observer.observe(el)
    } catch {
      mapError.value = true
      return
    } finally {
      initializing = false
    }
  }
  canvas.resize()
  draw()
}, { flush: 'post' })

onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
  canvas?.destroy()
})

const dayModel = computed({
  get: () => props.day,
  set: (v: number) => emit('update:day', Number(v)),
})

function inTripText(p: { googlePlaceId: string }) {
  const days = props.inTrip.get(p.googlePlaceId)
  return days?.length ? `${days.join(', ')}일차에 있음` : null
}
</script>

<template>
  <div class="bp">
    <SegmentedTabs v-model="mode" :options="modes" label="장소를 찾을 곳" variant="nav" size="sm" block />

    <div class="bp__controls">
      <label v-if="mode === 'bookmarks'" class="bp__field">
        <span class="bp__label">폴더</span>
        <select v-model="folderId" class="bp__select" :disabled="loadingFolders || !folders.length">
          <option v-for="f in folders" :key="f.bookmarkId" :value="f.bookmarkId">
            {{ f.name }} ({{ f.placeCount }})
          </option>
        </select>
      </label>
      <form v-else class="bp__field bp__searchform" role="search" @submit.prevent="search">
        <span class="bp__label">장소 이름</span>
        <span class="bp__searchrow">
          <input v-model="searchText" type="search" class="bp__select" placeholder="예: 성수 카페, 경복궁" aria-label="장소 이름으로 검색" />
          <button type="submit" class="bp__go" :disabled="searching || !searchText.trim()">찾기</button>
        </span>
      </form>
      <label class="bp__field bp__field--day">
        <span class="bp__label">넣을 날짜</span>
        <select v-model="dayModel" class="bp__select">
          <option v-for="n in dayCount" :key="n" :value="n">{{ n }}일차</option>
        </select>
      </label>
    </div>

    <label v-if="mode === 'bookmarks' && places.length > 5" class="bp__search">
      <span class="sr-only">북마크 장소 검색</span>
      <input v-model="query" type="search" placeholder="이름이나 주소로 찾기" />
    </label>

    <p v-if="mapError" class="bp__label" role="status">지도를 불러오지 못했어요. 목록에서 장소를 추가할 수 있어요.</p>
    <div v-if="!mapError" class="bp__map-tools">
      <button type="button" class="bp__toggle" role="switch" :aria-checked="showTrip"
        @click="showTrip = !showTrip">
        <span aria-hidden="true" />일정 장소 표시
      </button>
      <span class="bp__caption" role="status" :title="selectedTitle">
        {{ selectedTitle || (showTrip ? (tripPins.size ? '일정 장소 ' + tripPins.size + '곳' : '표시할 일정 장소 없음') : '') }}
      </span>
    </div>
    <div v-show="!mapError" class="bp__preview">
      <div ref="mapEl" class="bp__map" role="region" aria-label="장소 위치 지도" />
      <button v-if="selected" type="button" class="bp__reset" @click="resetView">전체 보기</button>
    </div>

    <template v-if="mode === 'search'">
      <p v-if="searchError" class="bp__msg error-text" role="alert">{{ searchError }}</p>
      <p v-else-if="searching" class="bp__msg">찾는 중…</p>
      <p v-else-if="!searched" class="bp__msg">
        장소 이름을 넣고 찾아보세요.<template v-if="near"> 일정에 있는 장소 근처부터 보여드려요.</template>
      </p>
      <p v-else-if="!results.length" class="bp__msg">「{{ searched }}」에 맞는 장소가 없어요. 다른 이름으로 찾아보세요.</p>
    </template>

    <template v-else>
      <p v-if="error" class="bp__msg error-text" role="alert">{{ error }}</p>
      <ul v-else-if="loadingFolders" class="bp__list" aria-busy="true" aria-label="북마크를 불러오는 중">
        <li v-for="n in 4" :key="n" class="bp__item">
          <span class="bp__body">
            <span class="skel" style="width: 60%; height: 14px" />
            <span class="skel" style="width: 80%; height: 11px; margin-top: 6px" />
          </span>
        </li>
      </ul>
      <p v-else-if="!folders.length" class="bp__msg">
        아직 북마크가 없어요. 분석 결과나 지도에서 마음에 드는 장소를 북마크해 보세요.
      </p>
      <ul v-else-if="loadingPlaces" class="bp__list" aria-busy="true" aria-label="장소를 불러오는 중">
        <li v-for="n in 4" :key="n" class="bp__item">
          <span class="bp__body">
            <span class="skel" style="width: 60%; height: 14px" />
            <span class="skel" style="width: 80%; height: 11px; margin-top: 6px" />
          </span>
        </li>
      </ul>
      <p v-else-if="!places.length" class="bp__msg">이 폴더에는 장소가 없어요.</p>
      <p v-else-if="!shown.length" class="bp__msg">「{{ query }}」에 맞는 장소가 없어요.</p>
    </template>

    <ul v-if="visible.length" ref="listEl" class="bp__list">
      <li v-for="(p, index) in visible" :key="p.googlePlaceId" class="bp__item"
        :class="{ 'is-in': inTripText(p), 'is-selected': selected === p.googlePlaceId }">
        <button type="button" class="bp__locate" :disabled="!located(p) || mapError"
          :aria-pressed="selected === p.googlePlaceId" @click="selectPlace(p.googlePlaceId)">
          <span class="bp__number">{{ located(p) ? index + 1 : '–' }}</span>
          <span class="bp__body">
            <span class="bp__name">
              {{ p.name }} <span class="bp__cat">{{ categoryLabel(p.category) }}</span>
            </span>
            <span v-if="inTripText(p)" class="bp__in">{{ inTripText(p) }}</span>
            <span v-else-if="p.address" class="bp__addr">{{ p.address }}</span>
            <span v-if="!located(p)" class="bp__addr">위치 정보 없음</span>
          </span>
        </button>
        <button
          type="button"
          class="bp__add"
          :disabled="adding !== null"
          :aria-label="`${p.name}을(를) ${day}일차에 추가`"
          @click="emit('add', { googlePlaceId: p.googlePlaceId, name: p.name })"
        >
          <span v-if="adding === p.googlePlaceId" class="bp__spin" aria-hidden="true" />
          <svg v-else width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          </svg>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.bp {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  height: 100%;
  overflow-y: auto;
}

.bp__map-tools, .bp__toggle {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bp__map-tools { justify-content: space-between; }
.bp__caption {
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bp__toggle {
  flex: none;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: var(--color-deep);
  font-size: var(--fs-small);
  font-weight: 700;
}

.bp__toggle span {
  display: flex;
  width: 34px;
  padding: 3px;
  border-radius: 20px;
  background: var(--color-border-strong);
}

.bp__toggle span::before {
  content: '';
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: white;
}

.bp__toggle[aria-checked=true] span { background: var(--color-primary); }
.bp__toggle[aria-checked=true] span::before { transform: translateX(14px); }

.bp__preview {
  position: relative;
  isolation: isolate;
  flex: 0 0 clamp(140px, 39%, 320px);
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background: var(--color-subtle);
}

.bp__map { height: 100%; isolation: isolate; }

.bp__reset {
  position: absolute;
  top: 10px;
  left: 10px;
  padding: 7px 12px;
  border: 1px solid var(--color-border);
  border-radius: 20px;
  background: var(--color-surface);
  color: var(--color-deep);
  font-size: var(--fs-caption);
  font-weight: 700;
  box-shadow: 0 2px 6px #0002;
}

.bp__locate {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
}

.bp__locate:disabled { cursor: default; opacity: 1; }
.bp__number {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--color-deep-tint);
  color: var(--color-deep);
  font-size: var(--fs-caption);
  font-weight: 700;
}

.bp__item.is-selected { border-color: var(--color-primary); background: var(--color-tab-active-bg); }
.is-selected .bp__number { background: var(--color-primary); color: white; }
.bp__body > span { display: block; }

.bp__controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(84px, 28%, 120px);
  gap: 8px;
}

.bp__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.bp__label {
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  font-weight: 700;
}

.bp__select,
.bp__search input {
  width: 100%;
  height: 38px;
  padding: 0 10px;
  border: 1px solid var(--color-border-input);
  border-radius: 10px;
  background: var(--color-surface);
  font: inherit;
  font-size: var(--fs-small);
}

.bp__select:focus-visible,
.bp__search input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.bp__searchrow input { min-width: 0; }

.bp__searchrow {
  display: flex;
  gap: 6px;
}

.bp__go {
  flex: none;
  height: 38px;
  padding: 0 14px;
  border: 0;
  border-radius: 10px;
  background: var(--color-primary);
  color: #fff;
  font-size: var(--fs-small);
  font-weight: 700;
}

.bp__go:disabled {
  opacity: 0.5;
}

.bp__go:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.bp__msg {
  padding: 18px 4px;
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  line-height: 1.6;
}

.bp__list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-height: 80px;
  margin: 0;
  padding: 0 4px 0 0;
  overflow-y: auto;
  list-style: none;
}

.bp__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 10px 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
}

.bp__item.is-in {
  background: var(--color-subtle);
}

.bp__item.is-in .bp__name {
  color: var(--color-ink-soft);
}

.bp__body {
  flex: 1;
  min-width: 0;
}

.bp__name {
  overflow: hidden;
  color: var(--color-ink);
  font-size: var(--fs-small);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bp__cat {
  margin-left: 4px;
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  font-weight: 600;
}

.bp__addr,
.bp__in {
  margin-top: 2px;
  overflow: hidden;
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bp__in {
  color: var(--color-primary);
  font-weight: 700;
}

.bp__add {
  flex: none;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--color-primary);
  border-radius: 10px;
  background: var(--color-surface);
  color: var(--color-primary);
}

.bp__add:hover:not(:disabled) {
  background: var(--color-primary);
  color: #fff;
}

.bp__add:disabled {
  opacity: 0.5;
}

.bp__add:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.bp__spin {
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: bp-spin 0.8s linear infinite;
}

@keyframes bp-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
