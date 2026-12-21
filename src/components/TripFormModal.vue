<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { todayIso } from '../utils/format'
import BaseButton from './BaseButton.vue'
import BaseModal from './BaseModal.vue'

export interface TripFormValue {
  title: string
  startDate: string
  endDate: string
}

/** 새 일정 만들기 / 일정 정보 수정 */
const props = defineProps<{
  open: boolean
  title?: string
  submitLabel?: string
  initial?: Partial<TripFormValue>
  busy?: boolean
  error?: string | null
}>()
const emit = defineEmits<{ close: []; submit: [value: TripFormValue] }>()

const form = reactive<TripFormValue>({ title: '', startDate: todayIso(), endDate: todayIso() })
const touched = ref(false)

watch(
  () => props.open,
  (open) => {
    if (!open) return
    touched.value = false
    form.title = props.initial?.title ?? ''
    form.startDate = props.initial?.startDate ?? todayIso()
    form.endDate = props.initial?.endDate ?? form.startDate
  },
)

const invalid = computed(() => {
  if (!form.title.trim()) return '일정 이름을 입력해 주세요.'
  if (!form.startDate || !form.endDate) return '날짜를 선택해 주세요.'
  if (form.endDate < form.startDate) return '종료일은 시작일보다 빠를 수 없어요.'
  const days = (Date.parse(form.endDate) - Date.parse(form.startDate)) / 86400000 + 1
  if (days > 30) return '일정은 최대 30일까지 만들 수 있어요.'
  return null
})

function submit() {
  touched.value = true
  if (invalid.value) return
  emit('submit', { title: form.title.trim(), startDate: form.startDate, endDate: form.endDate })
}
</script>

<template>
  <BaseModal :open="open" :title="title ?? '새 일정'" :width="460" @close="emit('close')">
    <form class="trip-form" novalidate @submit.prevent="submit">
      <div>
        <label class="field-label" for="trip-title">일정 이름</label>
        <input id="trip-title" v-model="form.title" class="input" maxlength="100" placeholder="예: 도쿄 3박 4일" />
      </div>
      <div class="trip-form__row">
        <div>
          <label class="field-label" for="trip-start">시작일</label>
          <input id="trip-start" v-model="form.startDate" class="input" type="date" />
        </div>
        <div>
          <label class="field-label" for="trip-end">종료일</label>
          <input id="trip-end" v-model="form.endDate" class="input" type="date" :min="form.startDate" />
        </div>
      </div>
      <p v-if="touched && invalid" class="error-text" role="alert">{{ invalid }}</p>
      <p v-else-if="error" class="error-text" role="alert">{{ error }}</p>
      <BaseButton type="submit" block :loading="busy">{{ submitLabel ?? '일정 만들기' }}</BaseButton>
    </form>
  </BaseModal>
</template>

<style scoped>
.trip-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.trip-form__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
</style>
