<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VueDraggable } from 'vue-draggable-plus'
import ActionDialog, { type DialogAction } from '../components/ActionDialog.vue'
import { errorMessage } from '../api/client'
import { tripApi } from '../api/endpoints'
import type { TripDetail, TripPlace } from '../api/types'
import RouteAttribution from '../components/RouteAttribution.vue'
import BaseButton from '../components/BaseButton.vue'
import TripPlaceDialog from '../components/TripPlaceDialog.vue'
import type { MapPlace } from '../map/mapCanvas'
import BaseModal from '../components/BaseModal.vue'
import EmptyState from '../components/EmptyState.vue'
import LoginRequired from '../components/LoginRequired.vue'
import SectionHeading from '../components/SectionHeading.vue'
import SegmentedTabs from '../components/SegmentedTabs.vue'
import TripBookmarkPanel, { type AddTarget } from '../components/TripBookmarkPanel.vue'
import TripFormModal, { type TripFormValue } from '../components/TripFormModal.vue'
import { useTripMap, type BoardDay } from '../composables/useTripMap'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import { dayColor } from '../utils/dayColors'
import { categoryLabel, formatDate, formatDistance, formatRange, routeLabel } from '../utils/format'

/**
 * 일정 상세: 왼쪽은 날짜별 장소 목록, 오른쪽은 지도.
 * 카드를 끌어다 놓아 순서를 바꾸거나 다른 날로 옮기면 지도의 핀 색과 동선이 바로 바뀐다.
 */
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const ui = useUiStore()
const action = ref<DialogAction | null>(null)

const trip = ref<TripDetail | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const saving = ref(false)
const editOpen = ref(false)
const editError = ref<string | null>(null)

const tripId = computed(() => String(route.params.tripId))

async function load() {
  loading.value = true
  error.value = null
  try {
    trip.value = await tripApi.get(tripId.value)
  } catch (e) {
    error.value = errorMessage(e, '일정을 불러오지 못했어요.')
  } finally {
    loading.value = false
  }
}

watch([() => auth.loggedIn, tripId], ([loggedIn]) => loggedIn && load(), { immediate: true })

/** 화면의 순서를 그대로 서버에 저장한다(모든 날의 모든 장소를 보내야 한다). */
async function saveOrder(days: { day: number; places: TripPlace[] }[]) {
  if (!trip.value) return
  saving.value = true
  try {
    trip.value = await tripApi.reorder(
      trip.value.tripId,
      days.map((d) => ({ day: d.day, tripPlaceIds: d.places.map((p) => Number(p.tripPlaceId)) })),
    )
  } catch (e) {
    ui.toast(errorMessage(e, '순서를 바꾸지 못했어요.'), 'error')
    await load()
  } finally {
    saving.value = false
  }
}

/* ---------- 끌어다 놓기 ---------- */

// 화면에서 직접 움직이는 사본. 놓는 순간 서버에 저장하고, 실패하면 서버 값으로 되돌린다
const board = ref<BoardDay[]>([])
const announce = ref('')

watch(
  trip,
  (t) => {
    board.value = (t?.days ?? []).map((d) => ({ day: d.day, date: d.date, places: [...d.places] }))
  },
  { immediate: true },
)

function orderKey(days: { day: number; places: TripPlace[] }[]) {
  return days.map((d) => `${d.day}:${d.places.map((p) => p.tripPlaceId).join(',')}`).join('|')
}

function commit() {
  dragKey.value = null
  if (!trip.value || orderKey(board.value) === orderKey(trip.value.days)) return
  saveOrder(board.value)
}

/* ---------- 지도 연동 ---------- */

const selected = ref<string>('all')
const selectedDay = computed(() => (selected.value === 'all' ? null : Number(selected.value)))
const dayTabs = computed(() => [
  { value: 'all', label: '전체' },
  ...board.value.map((d) => ({ value: String(d.day), label: `${d.day}일차` })),
])
const hoverKey = ref<string | null>(null)
const dragKey = ref<string | null>(null)
const flashKey = ref<string | null>(null)
const mapOpen = ref(true)

const detailPlace = ref<MapPlace | null>(null)
const detailError = ref('')

function showPlace(place: MapPlace) {
  detailError.value = ''
  detailPlace.value = place
}

const tripMap = useTripMap({
  onPlaceClick: showPlace,
  board,
  selectedDay,
  hoverKey,
  dragKey,
  onPinClick: (key) => {
    const place = board.value.flatMap(d => d.places).find(p => p.tripPlaceId === key)
    if (place && place.latitude != null && place.longitude != null) {
      showPlace({
        key, name: place.name, googlePlaceId: place.googlePlaceId, category: place.category,
        address: place.address, lat: place.latitude, lng: place.longitude,
      })
    }
    const el = document.querySelector<HTMLElement>(`[data-key="${key}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    flashKey.value = key
    hoverKey.value = key
    window.setTimeout(() => {
      if (flashKey.value === key) flashKey.value = null
    }, 1400)
  },
})

// 날짜 탭을 고르면 목록도 그날로 스크롤한다
watch(selectedDay, (day) => {
  if (day === null) return
  document.getElementById(`day-${day}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
})

function onDragStart(e: { item: HTMLElement }) {
  dragKey.value = e.item.dataset.key ?? null
}

function distanceText(day: number) {
  const d = tripMap.distanceOf(day)
  if (d === undefined) return '거리 계산 중…'
  if (d === null) return null
  return d === 0 ? null : `${routeLabel(tripMap.pathTypeOf(day))} ${formatDistance(d)}`
}

async function toggleMap() {
  mapOpen.value = !mapOpen.value
  await nextTick()
  tripMap.resize()
}

/** 키보드: 위/아래 화살표로 순서, 왼쪽/오른쪽 화살표로 전날/다음날로 옮긴다 */
function onGripKey(e: KeyboardEvent, dayIndex: number, index: number) {
  if (saving.value) return
  const days = board.value
  const list = days[dayIndex]!.places
  let targetDay = dayIndex
  let targetIndex = index
  if (e.key === 'ArrowUp') targetIndex = index - 1
  else if (e.key === 'ArrowDown') targetIndex = index + 1
  else if (e.key === 'ArrowLeft') targetDay = dayIndex - 1
  else if (e.key === 'ArrowRight') targetDay = dayIndex + 1
  else return
  e.preventDefault()
  if (targetDay < 0 || targetDay >= days.length) return
  if (targetDay === dayIndex && (targetIndex < 0 || targetIndex >= list.length)) return

  const [place] = list.splice(index, 1)
  const target = days[targetDay]!.places
  if (targetDay === dayIndex) target.splice(targetIndex, 0, place!)
  else target.push(place!)
  const pos = targetDay === dayIndex ? targetIndex : target.length - 1
  announce.value = `${place!.name}: ${days[targetDay]!.day}일차 ${pos + 1}번째`
  commit()
  // 옮긴 카드의 손잡이에 초점을 유지한다
  requestAnimationFrame(() => document.getElementById(`grip-${place!.tripPlaceId}`)?.focus())
}

/* ---------- 북마크에서 꺼내 넣기 ---------- */

/** 오른쪽 칸: 지도 또는 북마크 (넓은 화면). 좁은 화면에서는 북마크를 아래에서 올라오는 창으로 연다 */
const sideTab = ref<'map' | 'bookmarks'>('map')
const sideTabs = [
  { value: 'map' as const, label: '지도' },
  { value: 'bookmarks' as const, label: '장소 추가' },
]
const bookmarkSheet = ref(false)
const addDay = ref(1)
const showTripPlaces = ref(false)
const adding = ref<string | null>(null)

// 날짜 탭을 고르면 넣을 날짜도 그날로 맞춘다
watch(selectedDay, (day) => {
  if (day !== null) addDay.value = day
})
watch(trip, (t) => {
  if (t && addDay.value > t.dayCount) addDay.value = t.dayCount
})
watch(sideTab, async (tab) => {
  if (tab !== 'map') return
  await nextTick()
  tripMap.resize()
})

/** googlePlaceId → 그 장소가 들어 있는 날짜들 (목록에 「N일차에 있음」 표시) */
const inTrip = computed(() => {
  const map = new Map<string, number[]>()
  for (const d of board.value) {
    for (const p of d.places) {
      if (!p.googlePlaceId) continue
      const days = map.get(p.googlePlaceId) ?? []
      if (!days.includes(d.day)) map.set(p.googlePlaceId, [...days, d.day])
    }
  }
  return map
})

/** 검색할 때 기준 위치: 넣을 날짜의 마지막 장소, 없으면 일정의 아무 장소 */
const searchNear = computed(() => {
  const withPos = (list: TripPlace[]) => [...list].reverse().find((p) => p.latitude != null && p.longitude != null)
  const p =
    withPos(board.value.find((d) => d.day === addDay.value)?.places ?? []) ??
    withPos(board.value.flatMap((d) => d.places))
  return p ? { lat: p.latitude!, lng: p.longitude! } : null
})

async function addFromBookmark(place: AddTarget) {
  if (!trip.value || adding.value) return
  const day = addDay.value
  detailError.value = ''
  adding.value = place.googlePlaceId
  try {
    trip.value = await tripApi.addPlace(trip.value.tripId, { googlePlaceId: place.googlePlaceId, day })
    detailPlace.value = null
    ui.toast(`${day}일차에 「${place.name}」 추가 완료`)
    // 새로 들어간 카드를 잠깐 강조한다
    const added = trip.value.days.find((d) => d.day === day)?.places.at(-1)
    if (added) {
      flashKey.value = added.tripPlaceId
      await nextTick()
      if (!bookmarkSheet.value) {
        document.querySelector(`[data-key="${added.tripPlaceId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
      window.setTimeout(() => {
        if (flashKey.value === added.tripPlaceId) flashKey.value = null
      }, 1400)
    }
  } catch (e) {
    const message = errorMessage(e, '일정에 넣지 못했어요.')
    if (detailPlace.value) detailError.value = message
    else ui.toast(message, 'error')
  } finally {
    adding.value = null
  }
}

watch([tripId, () => auth.me?.userId], () => { action.value = null; detailPlace.value = null })

function removePlace(place: TripPlace) {
  const current = trip.value
  if (!current) return
  action.value = {
    title: '장소를 뺄까요?',
    message: `「${current.title}」 일정에서 이 장소를 제외해요.\n${place.name}`,
    button: '장소 빼기',
    async run() {
      saving.value = true
      try {
        await tripApi.removePlace(current.tripId, place.tripPlaceId)
        await load()
        ui.toast('일정에서 장소를 뺐어요.')
      } finally {
        saving.value = false
      }
    },
  }
}

async function updateTrip(value: TripFormValue) {
  if (!trip.value) return
  saving.value = true
  editError.value = null
  try {
    trip.value = await tripApi.update(trip.value.tripId, value)
    editOpen.value = false
  } catch (e) {
    editError.value = errorMessage(e, '일정을 고치지 못했어요.')
  } finally {
    saving.value = false
  }
}

function removeTrip() {
  const current = trip.value
  if (!current) return
  action.value = {
    title: '일정을 삭제할까요?',
    message: `「${current.title}」 일정을 삭제하면 복구할 수 없어요.`,
    button: '일정 삭제',
    async run() {
      await tripApi.remove(current.tripId)
      ui.toast('일정을 삭제했어요.')
      if (tripId.value === current.tripId) await router.push('/trips')
    },
  }
}
</script>

<template>
  <section class="page container">
    <ActionDialog v-if="action && auth.loggedIn" :action="action" @close="action = null" />
    <RouterLink to="/trips" class="back">← 내 일정</RouterLink>

    <LoginRequired v-if="!auth.loggedIn" description="로그인하면 여행 일정을 볼 수 있어요." />
    <div v-else-if="loading && !trip" class="skelpage" aria-busy="true" aria-label="일정을 불러오는 중">
      <span class="skel" style="width: 240px; max-width: 70%; height: 38px" />
      <span class="skel" style="width: 280px; max-width: 85%; height: 16px; margin-top: 12px" />
      <div class="workspace skelpage__ws">
        <div class="skelpage__days">
          <div v-for="d in 2" :key="d" class="skelpage__day">
            <span class="skel" style="width: 120px; height: 20px" />
            <div v-for="n in 3" :key="n" class="skelpage__stop">
              <span class="skel skel--round" style="width: 24px; height: 24px; flex: none" />
              <span class="skelpage__lines">
                <span class="skel" style="width: 55%; height: 14px" />
                <span class="skel" style="width: 35%; height: 11px" />
              </span>
            </div>
          </div>
        </div>
        <span class="skel skelpage__map" />
      </div>
    </div>
    <EmptyState v-else-if="error" title="일정을 열 수 없어요" :description="error" />
    <template v-else-if="trip">
      <SectionHeading
        as="h1"
        :title="trip.title"
        :description="`${formatRange(trip.startDate, trip.endDate)} · ${trip.dayCount}일 · 장소 ${trip.placeCount}곳`"
      >
        <BaseButton variant="outline" @click="editOpen = true">정보 수정</BaseButton>
        <BaseButton variant="danger" @click="removeTrip">삭제</BaseButton>
      </SectionHeading>

      <div class="workspace" :class="{ 'is-map-closed': !mapOpen }">
        <div class="workspace__list">
          <div class="toolbar">
            <SegmentedTabs v-model="selected" :options="dayTabs" label="지도에 강조할 날짜" />
            <span v-if="saving" class="toolbar__saving">저장 중…</span>
            <BaseButton class="toolbar__bookmark" variant="outline" size="sm" @click="bookmarkSheet = true">장소 추가</BaseButton>
          </div>
          <p class="sr-only" aria-live="polite">{{ announce }}</p>

          <div class="days" :aria-busy="saving">
            <section
              v-for="(d, di) in board"
              :id="`day-${d.day}`"
              :key="d.day"
              class="day"
              :class="{ 'is-dim': selectedDay !== null && selectedDay !== d.day }"
              :style="{ '--day': dayColor(d.day) }"
            >
              <header class="day__head">
                <span class="day__swatch" aria-hidden="true" />
                <h2 class="day__title">{{ d.day }}일차</h2>
                <span class="day__date">{{ formatDate(d.date) }}</span>
                <span class="day__count">
                  {{ d.places.length }}곳<template v-if="distanceText(d.day)"> · {{ distanceText(d.day) }}</template>
                </span>
              </header>
              <div class="day__drop">
                <VueDraggable
                  v-model="d.places"
                  tag="ol"
                  class="day__list"
                  group="trip-places"
                  :animation="180"
                  :disabled="saving"
                  filter=".tool"
                  :prevent-on-filter="false"
                  :delay="180"
                  :delay-on-touch-only="true"
                  ghost-class="stop--ghost"
                  chosen-class="stop--chosen"
                  drag-class="stop--drag"
                  @start="onDragStart"
                  @end="commit"
                >
                  <li
                    v-for="(p, i) in d.places"
                    :key="p.tripPlaceId"
                    :data-key="p.tripPlaceId"
                    class="stop"
                    :class="{ 'is-hover': hoverKey === p.tripPlaceId, 'is-flash': flashKey === p.tripPlaceId }"
                    @mouseenter="hoverKey = p.tripPlaceId"
                    @mouseleave="hoverKey = null"
                    @focusin="hoverKey = p.tripPlaceId"
                    @focusout="hoverKey = null"
                  >
                    <button
                      :id="`grip-${p.tripPlaceId}`"
                      type="button"
                      class="stop__grip"
                      :aria-label="`${p.name} 옮기기. 위아래 화살표로 순서, 좌우 화살표로 날짜를 바꿔요`"
                      @keydown="onGripKey($event, di, i)"
                    >
                      <span class="stop__no">{{ i + 1 }}</span>
                      <svg class="stop__dots" width="10" height="16" viewBox="0 0 10 16" aria-hidden="true">
                        <circle cx="2" cy="2" r="1.5" /><circle cx="8" cy="2" r="1.5" />
                        <circle cx="2" cy="8" r="1.5" /><circle cx="8" cy="8" r="1.5" />
                        <circle cx="2" cy="14" r="1.5" /><circle cx="8" cy="14" r="1.5" />
                      </svg>
                    </button>
                    <div class="stop__body">
                      <p class="stop__name">
                        {{ p.name }} <span class="stop__cat">{{ categoryLabel(p.category) }}</span>
                      </p>
                      <p v-if="p.address" class="stop__addr">{{ p.address }}</p>
                      <p v-if="p.latitude == null" class="stop__addr">위치 정보가 없어 지도에 표시되지 않아요</p>
                    </div>
                    <button
                      v-if="p.latitude != null"
                      type="button"
                      class="tool"
                      :aria-label="`${p.name} 지도에서 보기`"
                      @click="tripMap.focus(p)"
                    >
                      지도
                    </button>
                    <button type="button" class="tool tool--danger" :disabled="saving" @click="removePlace(p)">빼기</button>
                  </li>
                </VueDraggable>
                <p v-if="!d.places.length" class="day__empty">여기로 장소를 끌어다 놓거나, 「장소 추가」에서 북마크나 검색으로 넣어 보세요.</p>
              </div>
            </section>
          </div>
        </div>

        <aside class="workspace__map" aria-label="일정 지도">
          <SegmentedTabs v-model="sideTab" class="side-tabs" :options="sideTabs" label="오른쪽 칸 보기" block />
          <button type="button" class="map-toggle" :aria-expanded="mapOpen" @click="toggleMap">
            {{ mapOpen ? '지도 접기' : '지도 펼치기' }}
          </button>
          <div
            v-show="sideTab === 'map'"
            :ref="(el) => (tripMap.mapEl.value = el as HTMLElement | null)"
            class="tmap"
            role="region"
            aria-label="지도"
          />
          <RouteAttribution v-if="sideTab === 'map' && mapOpen && board.some(d => tripMap.pathTypeOf(d.day) === 'WALKING')" />
          <div v-if="sideTab === 'bookmarks'" class="side-panel">
            <TripBookmarkPanel
              v-model:day="addDay"
              v-model:show-trip="showTripPlaces"
              :board="board"
              :day-count="trip.dayCount"
              :in-trip="inTrip"
              :adding="adding"
              :near="searchNear"
              @add="addFromBookmark"
              @detail="showPlace"
            />
          </div>
        </aside>
      </div>

      <BaseModal :open="bookmarkSheet" title="장소 추가" :width="520" @close="bookmarkSheet = false">
        <div class="sheet-panel">
          <TripBookmarkPanel
            v-model:day="addDay"
            v-model:show-trip="showTripPlaces"
            :board="board"
            :day-count="trip.dayCount"
            :in-trip="inTrip"
            :adding="adding"
            :near="searchNear"
            @add="addFromBookmark"
            @detail="showPlace"
          />
        </div>
      </BaseModal>


      <TripPlaceDialog
        v-if="detailPlace"
        v-model:day="addDay"
        :place="detailPlace"
        :day-count="trip.dayCount"
        :included="inTrip.get(detailPlace.googlePlaceId) ?? []"
        :busy="adding !== null"
        :error="detailError"
        @close="detailPlace = null"
        @add="name => detailPlace && addFromBookmark({ googlePlaceId: detailPlace.googlePlaceId, name })"
      />

      <TripFormModal
        :open="editOpen"
        title="일정 정보 수정"
        submit-label="저장"
        :initial="{ title: trip.title, startDate: trip.startDate, endDate: trip.endDate }"
        :busy="saving"
        :error="editError"
        @close="editOpen = false"
        @submit="updateTrip"
      />
    </template>
  </section>
</template>

<style scoped>
.back {
  display: inline-block;
  margin-bottom: 16px;
  color: var(--color-ink-soft);
  font-weight: 700;
}

.muted {
  color: var(--color-ink-soft);
}

/* 왼쪽 목록 + 오른쪽 지도(화면에 붙어 따라오는) */
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
  gap: 24px;
  align-items: start;
  margin-top: 28px;
}

.workspace__map {
  position: sticky;
  top: calc(var(--header-h) + 16px);
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: calc(100vh - var(--header-h) - 32px);
  min-height: 420px;
}

.side-panel {
  flex: 1;
  min-height: 0;
  padding: 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-bg);
}

.sheet-panel {
  height: min(60vh, 520px);
}

/* 넓은 화면에서는 오른쪽 칸 탭을 쓰고, 목록 위 버튼은 좁은 화면에서만 */
.toolbar__bookmark {
  display: none;
}

.tmap {
  /* 지도 내부 레이어가 헤더·모달 위로 올라오지 않게 가둔다 */
  position: relative;
  z-index: 0;
  isolation: isolate;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-photo-placeholder);
}

.map-toggle {
  display: none;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.toolbar__saving {
  color: var(--color-primary);
  font-size: var(--fs-small);
  font-weight: 700;
}

.days {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 14px;
}

.skelpage {
  margin-top: 18px;
}

.skelpage__ws {
  margin-top: 28px;
}

.skelpage__days {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.skelpage__day {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.skelpage__stop {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
}

.skelpage__lines {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
}

.skelpage__map {
  min-height: 420px;
  border-radius: var(--radius-card);
}

.day {
  scroll-margin-top: calc(var(--header-h) + 16px);
  padding: 18px;
  border-top: 4px solid var(--day);
  transition: opacity 0.2s ease;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.day.is-dim {
  opacity: 0.55;
}

.day__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.day__swatch {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--day);
}

.day__title {
  font-size: var(--fs-card-title);
  line-height: var(--lh-card-title);
  font-weight: 700;
}

.day__date {
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
}

.day__count {
  margin-left: auto;
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
}

.hint__saving {
  margin-left: 6px;
  color: var(--color-primary);
  font-weight: 700;
}

/* 빈 날에도 놓을 자리가 있도록 목록에 최소 높이를 준다 */
.day__drop {
  position: relative;
  margin-top: 14px;
}

.day__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 72px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.day__empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 0 16px;
  border: 1.5px dashed var(--color-border-strong);
  border-radius: var(--radius-button);
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  text-align: center;
  pointer-events: none;
}

.stop {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px 10px 8px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  background: #fdfcf9;
  cursor: grab;
  user-select: none;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.stop:hover {
  border-color: var(--color-border-strong);
}

.stop:active {
  cursor: grabbing;
}

/* 들고 있는 카드가 놓일 자리 */
.stop--ghost {
  border: 1.5px dashed var(--color-primary);
  background: var(--color-tab-active-bg);
  box-shadow: none;
}

.stop--ghost > * {
  visibility: hidden;
}

/* 손에 들려 따라다니는 카드 */
.stop--drag {
  border-color: var(--color-primary);
  box-shadow: 0 14px 30px rgba(23, 43, 39, 0.18);
  transform: rotate(1.5deg);
}

.stop__grip {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--color-border-strong);
  cursor: inherit;
}

.stop__grip:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.stop__dots {
  fill: currentColor;
}

.stop:hover .stop__dots {
  color: var(--color-ink-soft);
}

.stop.is-hover {
  border-color: var(--day);
}

.stop.is-flash {
  border-color: var(--day);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--day) 25%, transparent);
}

.stop__no {
  flex: none;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--day);
  color: #fff;
  font-size: var(--fs-caption);
  font-weight: 700;
}

.stop__body {
  flex: 1;
  min-width: 0;
}

.stop__name {
  font-weight: 700;
}

.stop__cat {
  margin-left: 4px;
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  font-weight: 400;
}

.stop__addr {
  overflow: hidden;
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool {
  flex: none;
  height: 28px;
  padding: 0 9px;
  border: 1px solid var(--color-border-filter);
  border-radius: 7px;
  background: var(--color-surface);
  font-size: var(--fs-caption);
  font-weight: 700;
  cursor: pointer;
}

.tool:disabled {
  opacity: 0.45;
}

.tool--danger {
  color: var(--color-danger);
}

@media (prefers-reduced-motion: reduce) {
  .stop--drag {
    transform: none;
  }
}

/* 태블릿·모바일: 지도를 위에 붙여두고 접을 수 있게 */
@media (max-width: 900px) {
  /* 좁은 화면: 오른쪽 칸 탭 대신 목록 위 버튼으로 북마크 창을 연다. 지도는 늘 보인다 */
  .side-tabs,
  .side-panel {
    display: none;
  }

  .tmap {
    display: block !important;
  }

  .toolbar__bookmark {
    display: inline-flex;
    margin-left: auto;
  }

  .workspace {
    /* 1fr 만 쓰면 긴 주소 글자 때문에 칸이 화면보다 넓어진다 */
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }

  .workspace__map {
    order: -1;
    top: var(--header-h);
    z-index: 3;
    height: auto;
    min-height: 0;
    padding: 6px 0 8px;
    background: var(--color-bg);
  }

  /* 휴대폰에서는 목록이 더 많이 보이게 지도를 낮게 */
  .tmap {
    flex: none;
    height: min(30vh, 240px);
  }

  .is-map-closed .tmap {
    height: 0;
    border-width: 0;
  }

  /* 버튼은 지도 위 왼쪽 위에 얹고, 접혔을 때는 한 줄 막대로 */
  .map-toggle {
    position: absolute;
    z-index: 2;
    top: 14px;
    left: 8px;
    display: block;
    padding: 5px 11px;
    border: 1px solid var(--color-border-filter);
    border-radius: 8px;
    background: var(--color-surface);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
    font-size: var(--fs-caption);
    font-weight: 700;
  }

  .is-map-closed .workspace__map {
    padding: 4px 0;
  }

  .is-map-closed .map-toggle {
    position: static;
    width: 100%;
    box-shadow: none;
  }
}
</style>
