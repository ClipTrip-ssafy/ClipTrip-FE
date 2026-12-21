<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VueDraggable } from 'vue-draggable-plus'
import { errorMessage } from '../api/client'
import { tripApi } from '../api/endpoints'
import type { TripDetail, TripPlace } from '../api/types'
import BaseButton from '../components/BaseButton.vue'
import EmptyState from '../components/EmptyState.vue'
import LoginRequired from '../components/LoginRequired.vue'
import SectionHeading from '../components/SectionHeading.vue'
import SegmentedTabs from '../components/SegmentedTabs.vue'
import TripFormModal, { type TripFormValue } from '../components/TripFormModal.vue'
import { useTripMap, type BoardDay } from '../composables/useTripMap'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import { dayColor } from '../utils/dayColors'
import { categoryLabel, formatDate, formatDistance, formatRange } from '../utils/format'

/**
 * 일정 상세: 왼쪽은 날짜별 장소 목록, 오른쪽은 지도.
 * 카드를 끌어다 놓아 순서를 바꾸거나 다른 날로 옮기면 지도의 핀 색과 동선이 바로 바뀐다.
 */
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const ui = useUiStore()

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

const tripMap = useTripMap({
  board,
  selectedDay,
  hoverKey,
  dragKey,
  onPinClick: (key) => {
    // 핀을 누르면 목록의 그 카드로 스크롤하고 잠깐 강조한다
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
  return d === 0 ? null : formatDistance(d)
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

async function removePlace(place: TripPlace) {
  if (!trip.value || !confirm(`「${place.name}」을(를) 일정에서 뺄까요?`)) return
  saving.value = true
  try {
    await tripApi.removePlace(trip.value.tripId, place.tripPlaceId)
    await load()
  } catch (e) {
    ui.toast(errorMessage(e, '장소를 빼지 못했어요.'), 'error')
  } finally {
    saving.value = false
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

async function removeTrip() {
  if (!trip.value || !confirm(`「${trip.value.title}」 일정을 삭제할까요? 되돌릴 수 없어요.`)) return
  try {
    await tripApi.remove(trip.value.tripId)
    ui.toast('일정을 삭제했어요.')
    router.push('/trips')
  } catch (e) {
    ui.toast(errorMessage(e, '일정을 삭제하지 못했어요.'), 'error')
  }
}
</script>

<template>
  <section class="page container">
    <RouterLink to="/trips" class="back">← 내 일정</RouterLink>

    <LoginRequired v-if="!auth.loggedIn" description="로그인하면 여행 일정을 볼 수 있어요." />
    <p v-else-if="loading && !trip" class="muted">불러오는 중…</p>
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
          </div>
          <p class="hint">카드를 끌어다 놓으면 순서가 바뀌고, 다른 날에 놓으면 그날로 옮겨져요. 지도가 바로 따라 바뀌어요.</p>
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
                <p v-if="!d.places.length" class="day__empty">여기로 장소를 끌어다 놓거나, 분석 결과·북마크에서 추가해 보세요.</p>
              </div>
            </section>
          </div>
        </div>

        <aside class="workspace__map" aria-label="일정 지도">
          <button type="button" class="map-toggle" :aria-expanded="mapOpen" @click="toggleMap">
            {{ mapOpen ? '지도 접기' : '지도 펼치기' }}
          </button>
          <div :ref="(el) => (tripMap.mapEl.value = el as HTMLElement | null)" class="tmap" role="region" aria-label="지도" />
        </aside>
      </div>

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
  height: calc(100vh - var(--header-h) - 32px);
  min-height: 420px;
}

.tmap {
  /* 지도 내부 레이어가 헤더·모달 위로 올라오지 않게 가둔다 */
  position: relative;
  z-index: 0;
  isolation: isolate;
  height: 100%;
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

.hint {
  margin-top: 10px;
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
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
