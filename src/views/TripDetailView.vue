<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { errorMessage } from '../api/client'
import { tripApi } from '../api/endpoints'
import type { TripDetail, TripPlace } from '../api/types'
import BaseButton from '../components/BaseButton.vue'
import EmptyState from '../components/EmptyState.vue'
import LoginRequired from '../components/LoginRequired.vue'
import SectionHeading from '../components/SectionHeading.vue'
import TripFormModal, { type TripFormValue } from '../components/TripFormModal.vue'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import { categoryLabel, formatDate, formatRange } from '../utils/format'

/** 일정 상세: 날짜별 장소, 순서 바꾸기, 다른 날로 옮기기, 삭제 */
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

function cloneDays() {
  return (trip.value?.days ?? []).map((d) => ({ day: d.day, places: [...d.places] }))
}

function move(day: number, index: number, delta: -1 | 1) {
  const days = cloneDays()
  const list = days.find((d) => d.day === day)!.places
  const to = index + delta
  if (to < 0 || to >= list.length) return
  ;[list[index], list[to]] = [list[to]!, list[index]!]
  saveOrder(days)
}

function moveToDay(day: number, index: number, target: number) {
  if (target === day) return
  const days = cloneDays()
  const [place] = days.find((d) => d.day === day)!.places.splice(index, 1)
  days.find((d) => d.day === target)!.places.push(place!)
  saveOrder(days)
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
        :eyebrow="`${trip.dayCount} DAYS`"
        :title="trip.title"
        :description="`${formatRange(trip.startDate, trip.endDate)} · 장소 ${trip.placeCount}곳`"
      >
        <RouterLink v-slot="{ navigate }" :to="{ path: '/map', query: { trip: trip.tripId } }" custom>
          <BaseButton @click="navigate">지도에서 동선 보기</BaseButton>
        </RouterLink>
        <BaseButton variant="outline" @click="editOpen = true">정보 수정</BaseButton>
        <BaseButton variant="danger" @click="removeTrip">삭제</BaseButton>
      </SectionHeading>

      <div class="days" :aria-busy="saving">
        <section v-for="d in trip.days" :key="d.day" class="day">
          <header class="day__head">
            <h2 class="day__title">{{ d.day }}일차</h2>
            <span class="day__date">{{ formatDate(d.date) }}</span>
          </header>
          <ol v-if="d.places.length" class="day__list">
            <li v-for="(p, i) in d.places" :key="p.tripPlaceId" class="stop">
              <span class="stop__no">{{ i + 1 }}</span>
              <div class="stop__body">
                <p class="stop__name">
                  {{ p.name }} <span class="stop__cat">{{ categoryLabel(p.category) }}</span>
                </p>
                <p v-if="p.address" class="stop__addr">{{ p.address }}</p>
                <div class="stop__tools">
                  <button type="button" class="tool" :disabled="saving || i === 0" aria-label="위로" @click="move(d.day, i, -1)">↑</button>
                  <button
                    type="button"
                    class="tool"
                    :disabled="saving || i === d.places.length - 1"
                    aria-label="아래로"
                    @click="move(d.day, i, 1)"
                  >
                    ↓
                  </button>
                  <label class="sr-only" :for="`day-${p.tripPlaceId}`">날짜 옮기기</label>
                  <select
                    v-if="trip.dayCount > 1"
                    :id="`day-${p.tripPlaceId}`"
                    class="tool tool--select"
                    :value="d.day"
                    :disabled="saving"
                    @change="moveToDay(d.day, i, Number(($event.target as HTMLSelectElement).value))"
                  >
                    <option v-for="n in trip.dayCount" :key="n" :value="n">{{ n }}일차</option>
                  </select>
                  <button type="button" class="tool tool--danger" :disabled="saving" @click="removePlace(p)">빼기</button>
                </div>
              </div>
            </li>
          </ol>
          <p v-else class="day__empty">아직 장소가 없어요. 분석 결과나 북마크에서 추가해 보세요.</p>
        </section>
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

.days {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 16px;
  margin-top: 32px;
}

.day {
  padding: 18px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.day__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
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

.day__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}

.day__empty {
  margin-top: 12px;
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
}

.stop {
  display: flex;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  background: #fdfcf9;
}

.stop__no {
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
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

.stop__tools {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 8px;
}

.tool {
  height: 28px;
  min-width: 28px;
  padding: 0 8px;
  border: 1px solid var(--color-border-filter);
  border-radius: 7px;
  background: var(--color-surface);
  font-size: var(--fs-caption);
  font-weight: 700;
}

.tool:disabled {
  opacity: 0.45;
}

.tool--select {
  padding-right: 4px;
}

.tool--danger {
  color: var(--color-danger);
}

@media (max-width: 600px) {
  .days {
    grid-template-columns: 1fr;
  }
}
</style>
