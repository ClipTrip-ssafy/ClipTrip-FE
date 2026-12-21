<script setup lang="ts">
import L from 'leaflet'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { errorMessage } from '../api/client'
import { bookmarkApi, placeApi, routeApi, tripApi } from '../api/endpoints'
import type { BookmarkFolder, PlaceSearchItem, TripDetail, TripSummary } from '../api/types'
import BaseButton from '../components/BaseButton.vue'
import BookmarkPickerModal from '../components/BookmarkPickerModal.vue'
import LoginRequired from '../components/LoginRequired.vue'
import SegmentedTabs from '../components/SegmentedTabs.vue'
import TripPickerModal from '../components/TripPickerModal.vue'
import { useWhenLoggedIn } from '../composables/useRequireLogin'
import { useUiStore } from '../stores/ui'
import { categoryLabel, formatDistance } from '../utils/format'

/** 지도 (디자인에 없는 화면): 일정 동선 / 북마크 / 장소 검색 */
type Mode = 'trip' | 'bookmark' | 'search'

interface Pin {
  key: string
  name: string
  category: string | null
  address: string | null
  lat: number
  lng: number
  label?: string
  googlePlaceId?: string
}

const route = useRoute()
const router = useRouter()
const ui = useUiStore()

const mode = ref<Mode>(route.query.bookmark ? 'bookmark' : route.query.q ? 'search' : 'trip')
const modeOptions: { value: Mode; label: string }[] = [
  { value: 'trip', label: '일정' },
  { value: 'bookmark', label: '북마크' },
  { value: 'search', label: '검색' },
]

const mapEl = ref<HTMLElement | null>(null)
const map = shallowRef<L.Map | null>(null)
const layer = shallowRef<L.LayerGroup | null>(null)

const trips = ref<TripSummary[]>([])
const tripId = ref<string | null>((route.query.trip as string) ?? null)
const trip = ref<TripDetail | null>(null)
const day = ref<number>(1)
const distance = ref<number | null>(null)

const folders = ref<BookmarkFolder[]>([])
const folderId = ref<string | null>((route.query.bookmark as string) ?? null)

const query = ref((route.query.q as string) ?? '')
const results = ref<PlaceSearchItem[]>([])

const pins = ref<Pin[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const activeKey = ref<string | null>(null)

const bookmarkTarget = ref<Pin | null>(null)
const tripTarget = ref<Pin | null>(null)
const busy = ref(false)

const dayOptions = computed(() =>
  (trip.value?.days ?? []).map((d) => ({ value: String(d.day), label: `${d.day}일차` })),
)
const dayModel = computed({
  get: () => String(day.value),
  set: (v: string) => (day.value = Number(v)),
})

/* ---------- 지도 ---------- */

onMounted(() => {
  if (!mapEl.value) return
  map.value = L.map(mapEl.value, { zoomControl: false }).setView([35.6812, 139.7671], 11)
  L.control.zoom({ position: 'bottomright' }).addTo(map.value)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map.value)
  layer.value = L.layerGroup().addTo(map.value)
  draw()
})

onBeforeUnmount(() => map.value?.remove())

function pinIcon(label: string, active: boolean) {
  return L.divIcon({
    className: '',
    html: `<span class="map-pin${active ? ' is-active' : ''}">${label}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  })
}

function draw(paths: [number, number][][] = []) {
  const m = map.value
  const g = layer.value
  if (!m || !g) return
  g.clearLayers()
  paths.forEach((path) =>
    L.polyline(path, { color: '#28766d', weight: 4, opacity: 0.85 }).addTo(g),
  )
  pins.value.forEach((p, i) => {
    L.marker([p.lat, p.lng], { icon: pinIcon(p.label ?? String(i + 1), p.key === activeKey.value), title: p.name })
      .on('click', () => (activeKey.value = p.key))
      .addTo(g)
  })
  if (pins.value.length) {
    const bounds = L.latLngBounds(pins.value.map((p) => [p.lat, p.lng] as [number, number]))
    m.fitBounds(bounds, { padding: [60, 60], maxZoom: 15 })
  }
}

function focus(pin: Pin) {
  activeKey.value = pin.key
  map.value?.setView([pin.lat, pin.lng], Math.max(map.value.getZoom(), 15))
  draw(lastPaths)
}

let lastPaths: [number, number][][] = []

/* ---------- 데이터 ---------- */

async function loadTripList() {
  trips.value = (await tripApi.list()).items
  if (!tripId.value) tripId.value = trips.value[0]?.tripId ?? null
}

async function showTrip() {
  pins.value = []
  distance.value = null
  lastPaths = []
  if (!tripId.value) return draw()
  loading.value = true
  error.value = null
  try {
    if (trip.value?.tripId !== tripId.value) {
      trip.value = await tripApi.get(tripId.value)
      if (!trip.value.days.some((d) => d.day === day.value)) day.value = 1
    }
    const stops = (trip.value.days.find((d) => d.day === day.value)?.places ?? []).filter(
      (p) => p.latitude != null && p.longitude != null,
    )
    pins.value = stops.map((p, i) => ({
      key: p.tripPlaceId,
      name: p.name,
      category: p.category,
      address: p.address,
      lat: p.latitude!,
      lng: p.longitude!,
      label: String(i + 1),
      googlePlaceId: p.googlePlaceId,
    }))
    if (stops.length >= 2) {
      const r = await routeApi.get(stops.map((p) => Number(p.placeId)))
      distance.value = r.totalDistanceMeters
      lastPaths = r.legs.map((leg) => leg.path)
    }
  } catch (e) {
    error.value = errorMessage(e, '동선을 불러오지 못했어요.')
  } finally {
    loading.value = false
    draw(lastPaths)
  }
}

async function loadFolderList() {
  folders.value = (await bookmarkApi.listFolders()).items
  if (!folderId.value) folderId.value = folders.value[0]?.bookmarkId ?? null
}

async function showFolder() {
  pins.value = []
  lastPaths = []
  if (!folderId.value) return draw()
  loading.value = true
  error.value = null
  try {
    const items = (await bookmarkApi.listPlaces(folderId.value)).items
    pins.value = items
      .filter((p) => p.latitude != null && p.longitude != null)
      .map((p, i) => ({
        key: p.placeId,
        name: p.name,
        category: p.category,
        address: p.address,
        lat: p.latitude!,
        lng: p.longitude!,
        label: String(i + 1),
        googlePlaceId: p.googlePlaceId,
      }))
  } catch (e) {
    error.value = errorMessage(e, '북마크를 불러오지 못했어요.')
  } finally {
    loading.value = false
    draw()
  }
}

async function search() {
  const q = query.value.trim()
  if (!q) return
  router.replace({ query: { q } })
  loading.value = true
  error.value = null
  lastPaths = []
  try {
    results.value = (await placeApi.search({ query: q, size: 20 })).items
    pins.value = results.value.map((p, i) => ({
      key: p.googlePlaceId,
      name: p.name,
      category: p.category,
      address: p.address,
      lat: p.latitude,
      lng: p.longitude,
      label: String(i + 1),
      googlePlaceId: p.googlePlaceId,
    }))
    if (!results.value.length) error.value = '검색 결과가 없어요.'
  } catch (e) {
    error.value = errorMessage(e, '장소를 검색하지 못했어요.')
  } finally {
    loading.value = false
    draw()
  }
}

async function refresh() {
  activeKey.value = null
  error.value = null
  try {
    if (mode.value === 'trip') {
      if (!trips.value.length) await loadTripList()
      await showTrip()
    } else if (mode.value === 'bookmark') {
      if (!folders.value.length) await loadFolderList()
      await showFolder()
    } else {
      pins.value = []
      draw()
      if (query.value.trim()) await search()
    }
  } catch (e) {
    error.value = errorMessage(e)
  }
}

const auth = useWhenLoggedIn(refresh)

watch(mode, () => auth.loggedIn && refresh())
watch([tripId, day], () => mode.value === 'trip' && auth.loggedIn && showTrip())
watch(folderId, () => mode.value === 'bookmark' && auth.loggedIn && showFolder())

/* ---------- 담기 ---------- */

async function onBookmarkPick(folder: BookmarkFolder) {
  if (!bookmarkTarget.value?.googlePlaceId) return
  busy.value = true
  try {
    await bookmarkApi.addPlace(folder.bookmarkId, { googlePlaceId: bookmarkTarget.value.googlePlaceId })
    ui.toast(`「${folder.name}」에 담았어요.`)
    bookmarkTarget.value = null
  } catch (e) {
    ui.toast(errorMessage(e, '북마크에 담지 못했어요.'), 'error')
  } finally {
    busy.value = false
  }
}

async function onTripPick(t: TripSummary, d: number) {
  if (!tripTarget.value?.googlePlaceId) return
  busy.value = true
  try {
    await tripApi.addPlace(t.tripId, { googlePlaceId: tripTarget.value.googlePlaceId, day: d })
    ui.toast(`「${t.title}」 ${d}일차에 추가했어요.`)
    tripTarget.value = null
    if (t.tripId === trip.value?.tripId) trip.value = null
  } catch (e) {
    ui.toast(errorMessage(e, '일정에 추가하지 못했어요.'), 'error')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="mapview">
    <aside class="panel">
      <SegmentedTabs v-model="mode" :options="modeOptions" label="지도 보기 방식" variant="nav" class="panel__tabs" />

      <LoginRequired v-if="!auth.loggedIn" description="로그인하면 일정 동선과 북마크를 지도에서 볼 수 있어요." />
      <template v-else>
        <div v-if="mode === 'trip'" class="panel__controls">
          <label class="field-label" for="map-trip">일정</label>
          <select id="map-trip" v-model="tripId" class="input">
            <option v-if="!trips.length" :value="null">일정이 없어요</option>
            <option v-for="t in trips" :key="t.tripId" :value="t.tripId">{{ t.title }}</option>
          </select>
          <SegmentedTabs
            v-if="dayOptions.length > 1"
            v-model="dayModel"
            :options="dayOptions"
            label="날짜"
            class="panel__days"
          />
          <p v-if="distance !== null" class="panel__distance">
            이동 거리 <strong>{{ formatDistance(distance) }}</strong>
          </p>
        </div>

        <div v-else-if="mode === 'bookmark'" class="panel__controls">
          <label class="field-label" for="map-folder">북마크 폴더</label>
          <select id="map-folder" v-model="folderId" class="input">
            <option v-if="!folders.length" :value="null">폴더가 없어요</option>
            <option v-for="f in folders" :key="f.bookmarkId" :value="f.bookmarkId">{{ f.name }} ({{ f.placeCount }})</option>
          </select>
        </div>

        <form v-else class="panel__controls panel__search" role="search" @submit.prevent="search">
          <label class="sr-only" for="map-q">장소 검색</label>
          <input id="map-q" v-model="query" class="input" placeholder="예: 아사쿠사 카페" />
          <BaseButton type="submit" :loading="loading">검색</BaseButton>
        </form>

        <p v-if="loading" class="muted">불러오는 중…</p>
        <p v-else-if="error" class="error-text">{{ error }}</p>

        <ol class="panel__list">
          <li v-for="(pin, i) in pins" :key="pin.key">
            <div class="row" :class="{ 'is-active': pin.key === activeKey }">
              <button type="button" class="row__main" @click="focus(pin)">
                <span class="row__no">{{ pin.label ?? i + 1 }}</span>
                <span class="row__text">
                  <span class="row__name">{{ pin.name }}</span>
                  <span class="row__meta">{{ categoryLabel(pin.category) }}<template v-if="pin.address"> · {{ pin.address }}</template></span>
                </span>
              </button>
              <div v-if="mode === 'search'" class="row__actions">
                <BaseButton size="xs" variant="subtle" @click="bookmarkTarget = pin">북마크 추가</BaseButton>
                <BaseButton size="xs" variant="outline" @click="tripTarget = pin">일정에 추가</BaseButton>
              </div>
            </div>
          </li>
        </ol>
        <p v-if="!loading && !error && !pins.length && mode !== 'search'" class="muted">
          {{ mode === 'trip' ? '이 날에는 지도에 표시할 장소가 없어요.' : '이 폴더에는 장소가 없어요.' }}
        </p>
      </template>
    </aside>

    <div ref="mapEl" class="map" role="region" aria-label="지도" />

    <BookmarkPickerModal
      :open="bookmarkTarget !== null"
      :busy="busy"
      :subtitle="bookmarkTarget?.name"
      @close="bookmarkTarget = null"
      @pick="onBookmarkPick"
    />
    <TripPickerModal
      :open="tripTarget !== null"
      :busy="busy"
      :subtitle="tripTarget?.name"
      @close="tripTarget = null"
      @pick="onTripPick"
      @create="router.push('/trips')"
    />
  </div>
</template>

<style scoped>
.mapview {
  display: grid;
  grid-template-columns: 380px minmax(0, 1fr);
  height: calc(100vh - var(--header-h));
  border-top: 1px solid var(--color-border);
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
  overflow-y: auto;
  border-right: 1px solid var(--color-border);
  background: var(--color-bg);
}

.panel__tabs {
  align-self: flex-start;
}

.panel__controls {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel__search {
  flex-direction: row;
}

.panel__days {
  align-self: flex-start;
}

.panel__distance {
  color: var(--color-ink-soft);
}

.panel__distance strong {
  color: var(--color-primary);
}

.muted {
  color: var(--color-ink-soft);
}

.panel__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  background: var(--color-surface);
}

.row.is-active {
  border-color: var(--color-primary);
}

.row__main {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 11px 12px;
  border: 0;
  background: transparent;
  text-align: left;
}

.row__no {
  flex: none;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #fff;
  font-size: var(--fs-caption);
  font-weight: 700;
}

.row__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.row__name {
  font-weight: 700;
}

.row__meta {
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  line-height: var(--lh-caption);
}

.row__actions {
  display: flex;
  gap: 6px;
  padding: 0 12px 11px 46px;
}

.map {
  min-height: 300px;
  background: var(--color-photo-placeholder);
}

.map :deep(.map-pin) {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: var(--color-primary);
  color: #fff;
  font: 700 12px/1 var(--font-sans);
  box-shadow: 0 3px 10px rgba(23, 43, 39, 0.35);
}

.map :deep(.map-pin.is-active) {
  background: var(--color-deep);
  transform: scale(1.2);
}

@media (max-width: 1024px) {
  .mapview {
    grid-template-columns: 320px minmax(0, 1fr);
  }
}

@media (max-width: 600px) {
  .mapview {
    display: flex;
    flex-direction: column-reverse;
    height: auto;
  }

  .map {
    height: 52vh;
  }

  .panel {
    border-right: 0;
    overflow: visible;
  }
}
</style>
