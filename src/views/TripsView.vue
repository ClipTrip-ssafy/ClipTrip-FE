<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { errorMessage } from '../api/client'
import { tripApi } from '../api/endpoints'
import type { TripSummary } from '../api/types'
import BaseButton from '../components/BaseButton.vue'
import EmptyState from '../components/EmptyState.vue'
import LoginRequired from '../components/LoginRequired.vue'
import SectionHeading from '../components/SectionHeading.vue'
import TripFormModal, { type TripFormValue } from '../components/TripFormModal.vue'
import { useWhenLoggedIn } from '../composables/useRequireLogin'
import { formatRange } from '../utils/format'

/** 내 일정 (디자인에 없는 화면 — 영상 보관함 스타일을 따른다) */
const router = useRouter()
const trips = ref<TripSummary[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const formOpen = ref(false)
const busy = ref(false)
const formError = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    trips.value = (await tripApi.list()).items
  } catch (e) {
    error.value = errorMessage(e, '일정을 불러오지 못했어요.')
  } finally {
    loading.value = false
  }
}

const auth = useWhenLoggedIn(load)

async function create(value: TripFormValue) {
  busy.value = true
  formError.value = null
  try {
    const trip = await tripApi.create(value)
    formOpen.value = false
    router.push(`/trips/${trip.tripId}`)
  } catch (e) {
    formError.value = errorMessage(e, '일정을 만들지 못했어요.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="page container">
    <SectionHeading as="h1" title="내 일정">
      <BaseButton v-if="auth.loggedIn" @click="formOpen = true">새 일정</BaseButton>
    </SectionHeading>

    <div class="trips__body">
      <LoginRequired v-if="!auth.loggedIn" description="로그인하면 여행 일정을 만들고 저장할 수 있어요." />
      <ul v-else-if="loading" class="trips__grid" aria-busy="true" aria-label="일정을 불러오는 중">
        <li v-for="n in 6" :key="n">
          <div class="trip trip--skel">
            <span class="skel" style="width: 42px; height: 23px; border-radius: 12px" />
            <span class="skel" style="width: 62%; height: 20px; margin-top: 8px" />
            <span class="skel" style="width: 78%; height: 13px; margin-top: 6px" />
          </div>
        </li>
      </ul>
      <p v-else-if="error" class="error-text">{{ error }}</p>
      <ul v-else-if="trips.length" class="trips__grid">
        <li v-for="trip in trips" :key="trip.tripId">
          <RouterLink :to="`/trips/${trip.tripId}`" class="trip">
            <span class="trip__badge">{{ trip.dayCount }}일</span>
            <h2 class="trip__title">{{ trip.title }}</h2>
            <p class="trip__meta">{{ formatRange(trip.startDate, trip.endDate) }} · 장소 {{ trip.placeCount }}곳</p>
          </RouterLink>
        </li>
      </ul>
      <EmptyState v-else title="아직 만든 일정이 없어요" description="영상 분석 결과에서 바로 일정을 만들거나, 새 일정을 만들어 보세요.">
        <BaseButton @click="formOpen = true">새 일정</BaseButton>
      </EmptyState>
    </div>

    <TripFormModal :open="formOpen" :busy="busy" :error="formError" @close="formOpen = false" @submit="create" />
  </section>
</template>

<style scoped>
.trips__body {
  margin-top: 32px;
}

.muted {
  color: var(--color-ink-soft);
}

.trips__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 15.9px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.trip {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  height: 100%;
  padding: 20px 18px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  transition:
    box-shadow 0.15s,
    transform 0.15s;
}

.trip--skel {
  pointer-events: none;
}

.trip:hover {
  box-shadow: 0 10px 28px rgba(23, 43, 39, 0.1);
  transform: translateY(-2px);
}

.trip__badge {
  display: inline-flex;
  align-items: center;
  height: 23px;
  padding: 0 9px;
  border-radius: 11.5px;
  background: var(--color-tab-active-bg);
  color: var(--color-primary);
  font-size: var(--fs-caption);
  font-weight: 700;
}

.trip__title {
  margin-top: 4px;
  font-size: var(--fs-card-title);
  line-height: var(--lh-card-title);
  font-weight: 700;
}

.trip__meta {
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

@media (max-width: 1024px) {
  .trips__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .trips__grid {
    grid-template-columns: 1fr;
  }
}
</style>
