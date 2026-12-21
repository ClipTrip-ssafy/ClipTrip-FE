<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { errorMessage } from '../api/client'
import { tripApi } from '../api/endpoints'
import type { TripSummary } from '../api/types'
import { formatRange } from '../utils/format'
import BaseButton from './BaseButton.vue'
import BaseModal from './BaseModal.vue'

/** 장소를 넣을 일정과 날짜(몇째 날)를 고른다. */
const props = defineProps<{ open: boolean; subtitle?: string; busy?: boolean }>()
const emit = defineEmits<{ close: []; pick: [trip: TripSummary, day: number]; create: [] }>()

const trips = ref<TripSummary[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const selectedId = ref<string | null>(null)
const day = ref(1)

const selected = computed(() => trips.value.find((t) => t.tripId === selectedId.value) ?? null)

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    loading.value = true
    error.value = null
    try {
      trips.value = (await tripApi.list()).items
      selectedId.value = trips.value[0]?.tripId ?? null
      day.value = 1
    } catch (e) {
      error.value = errorMessage(e, '일정을 불러오지 못했어요.')
    } finally {
      loading.value = false
    }
  },
)

watch(selectedId, () => (day.value = 1))
</script>

<template>
  <BaseModal :open="open" title="일정에 추가" :width="460" @close="emit('close')">
    <p v-if="subtitle" class="lead picker__sub">{{ subtitle }}</p>
    <p v-if="loading" class="picker__muted">일정을 불러오는 중…</p>
    <template v-else-if="trips.length">
      <fieldset class="picker__group">
        <legend class="field-label">일정</legend>
        <label v-for="trip in trips" :key="trip.tripId" class="picker__item" :class="{ 'is-on': selectedId === trip.tripId }">
          <input v-model="selectedId" class="sr-only" type="radio" name="trip" :value="trip.tripId" />
          <span class="picker__name">{{ trip.title }}</span>
          <span class="picker__muted">{{ formatRange(trip.startDate, trip.endDate) }}</span>
        </label>
      </fieldset>
      <div v-if="selected" class="picker__day">
        <label class="field-label" for="trip-day">날짜</label>
        <select id="trip-day" v-model.number="day" class="input">
          <option v-for="n in selected.dayCount" :key="n" :value="n">{{ n }}일차</option>
        </select>
      </div>
    </template>
    <p v-else class="picker__muted">아직 일정이 없어요. 새 일정을 먼저 만들어 주세요.</p>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>

    <template #footer>
      <BaseButton :disabled="!selected" :loading="busy" @click="selected && emit('pick', selected, day)">
        이 일정에 추가
      </BaseButton>
      <BaseButton variant="outline" @click="emit('create')">새 일정 만들기</BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.picker__sub {
  margin-bottom: 12px;
}

.picker__group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  border: 0;
}

.picker__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  background: #fdfcf9;
  cursor: pointer;
}

.picker__item.is-on {
  border-color: var(--color-primary);
  box-shadow: inset 0 0 0 1px var(--color-primary);
}

.picker__item:focus-within {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.picker__name {
  font-weight: 700;
}

.picker__muted {
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

.picker__day {
  margin-top: 14px;
}
</style>
