<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { errorMessage } from '../api/client'
import { bookmarkApi, placeApi, routeApi, tripApi } from '../api/endpoints'
import type { BookmarkFolder, PlaceSearchItem, TripDetail, TripSummary } from '../api/types'
import RouteAttribution from '../components/RouteAttribution.vue'
import BaseButton from '../components/BaseButton.vue'
import BookmarkPickerModal from '../components/BookmarkPickerModal.vue'
import LoginRequired from '../components/LoginRequired.vue'
import PlaceDetailCard from '../components/PlaceDetailCard.vue'
import SegmentedTabs from '../components/SegmentedTabs.vue'
import TripPickerModal from '../components/TripPickerModal.vue'
import { useWhenLoggedIn } from '../composables/useRequireLogin'
import { createMapCanvas, type MapCanvas, type MapPath } from '../map/mapCanvas'
import { useUiStore } from '../stores/ui'
import { categoryLabel, formatDistance, routeLabel } from '../utils/format'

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
const canvas = shallowRef<MapCanvas | null>(null)

const trips = ref<TripSummary[]>([])
const tripId = ref<string | null>((route.query.trip as string) ?? null)
const trip = ref<TripDetail | null>(null)
const day = ref<number>(1)
const pathType = ref<string>()
const distance = ref<number | null>(null)

const folders = ref<BookmarkFolder[]>([])
const folderId = ref<string | null>((route.query.bookmark as string) ?? null)

const query = ref((route.query.q as string) ?? '')
const results = ref<PlaceSearchItem[]>([])

const pins = ref<Pin[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const activeKey = ref<string | null>(null)

// 핀이나 목록을 누르면 그 장소의 상세 카드를 지도 위에 띄운다
const poi = ref<Pin | null>(null)
const activePin = computed(() => poi.value?.key === activeKey.value
  ? poi.value
  : pins.value.find(p => p.key === activeKey.value) ?? null)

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

let unmounted = false

onMounted(async () => {
  if (!mapEl.value) return
  const c = await createMapCanvas(mapEl.value, (key) => (activeKey.value = key), {
    onPlaceClick(place) {
      poi.value = place
      activeKey.value = place.key
    },
  })
  if (unmounted) return c.destroy()
  canvas.value = c
  draw(lastPaths)
})

onBeforeUnmount(() => {
  unmounted = true
  canvas.value?.destroy()
})

function mapPins() {
  return pins.value.map((p, i) => ({
    key: p.key,
    lat: p.lat,
    lng: p.lng,
    label: p.label ?? String(i + 1),
    title: p.name,
    active: p.key === activeKey.value,
  }))
}

/** 데이터가 바뀌었을 때: 다시 그리고 전부 보이게 맞춘다 */
function draw(paths: MapPath[] = []) {
  canvas.value?.render(mapPins(), paths, true)
}

// 선택만 바뀌었을 때는 화면 위치를 그대로 두고 핀 강조만 바꾼다
watch(activeKey, () => canvas.value?.render(mapPins(), lastPaths, false))

function focus(pin: Pin) {
  activeKey.value = pin.key
  canvas.value?.focus(pin.lat, pin.lng)
}

let lastPaths: MapPath[] = []

/* ---------- 데이터 ---------- */

async function loadTripList() {
  trips.value = (await tripApi.list()).items
  if (!tripId.value) tripId.value = trips.value[0]?.tripId ?? null
}

let tripRequest = 0
async function showTrip() {
  const request = ++tripRequest
  const stale = () => request !== tripRequest || mode.value !== 'trip'
  pins.value = []
  distance.value = null
  lastPaths = []
  if (!tripId.value) return draw()
  loading.value = true
  error.value = null
  try {
    if (trip.value?.tripId !== tripId.value) {
      const loaded = await tripApi.get(tripId.value)
      if (stale()) return
      trip.value = loaded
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
      if (stale()) return
      pathType.value = r.pathType
      distance.value = r.totalDistanceMeters
      lastPaths = r.legs.map((leg) => leg.path)
    }
  } catch (e) {
    if (!stale()) error.value = errorMessage(e, '동선을 불러오지 못했어요.')
  } finally {
    if (!stale()) {
      loading.value = false
      draw(lastPaths)
    }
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
            {{ routeLabel(pathType) }} <strong>{{ formatDistance(distance) }}</strong>
          </p>
          <RouteAttribution v-if="distance !== null && pathType === 'WALKING'" />
          <!-- 지도 탭은 보기 전용. 순서·날짜를 바꾸는 편집은 일정 상세에서 한다 -->
          <RouterLink v-if="tripId" v-slot="{ navigate }" :to="`/trips/${tripId}`" custom>
            <BaseButton variant="outline" size="sm" class="panel__edit" @click="navigate">이 일정 편집하기</BaseButton>
          </RouterLink>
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

        <p v-if="!loading && error" class="error-text">{{ error }}</p>

        <ol v-if="loading" class="panel__list" aria-busy="true" aria-label="장소를 불러오는 중">
          <li v-for="n in 5" :key="n" class="row skelrow">
            <span class="skel skel--round" style="width: 26px; height: 26px; flex: none" />
            <span class="skelrow__lines">
              <span class="skel" style="width: 60%; height: 14px" />
              <span class="skel" style="width: 85%; height: 11px" />
            </span>
          </li>
        </ol>
        <ol v-else class="panel__list">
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

    <div class="stage">
      <div ref="mapEl" class="map" role="region" aria-label="지도" />
      <PlaceDetailCard
        v-if="activePin"
        class="stage__detail"
        :target="activePin"
        @close="activeKey = null"
        @bookmark="bookmarkTarget = $event"
        @trip="tripTarget = $event"
      />
    </div>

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

.panel__edit {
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

.skelrow {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
}

.skelrow__lines {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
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

.stage {
  position: relative;
  min-width: 0;
  min-height: 300px;
}

.stage .map {
  position: absolute;
  inset: 0;
}

/* 지도 위 왼쪽 위에 뜨는 상세 카드. 지도 레이어(z-index 0)보다 위 */
.stage__detail {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 2;
  width: min(360px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  overflow-y: auto;
}

.map {
  /* Leaflet 내부 레이어(z-index 400~1000)가 로그인 창·챗봇·메뉴 위로 올라오지 않게 지도 안에 가둔다 */
  position: relative;
  z-index: 0;
  isolation: isolate;
  min-height: 300px;
  background: var(--color-photo-placeholder);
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

  .stage {
    height: 52vh;
  }

  .stage__detail {
    top: auto;
    bottom: 12px;
    left: 12px;
    width: calc(100% - 24px);
    max-height: calc(100% - 24px);
  }

  .panel {
    border-right: 0;
    overflow: visible;
  }
}
</style>
