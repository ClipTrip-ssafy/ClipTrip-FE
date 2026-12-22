<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { MapPlace } from '../map/mapCanvas'
import BaseButton from './BaseButton.vue'
import PlaceDetailCard from './PlaceDetailCard.vue'

const props = defineProps<{
  place: MapPlace
  dayCount: number
  included: number[]
  busy: boolean
  error: string
}>()
const day = defineModel<number>('day', { required: true })
const emit = defineEmits<{ close: []; add: [name: string] }>()
const dialog = ref<HTMLDialogElement>()

function close() {
  if (props.busy) return
  dialog.value?.close()
  emit('close')
}

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="place-dialog" aria-label="장소 상세" @cancel.prevent="close"
    @keydown.esc.stop.prevent="close" @click.self="close">
    <PlaceDetailCard :target="place" @close="close">
      <template #actions="{ placeName }">
        <div class="trip-actions">
          <p v-if="included.length">이미 {{ included.join(', ') }}일차에 담긴 장소예요.</p>
          <div class="trip-row">
            <select v-model.number="day" class="input" aria-label="추가할 일차" :disabled="busy">
              <option v-for="n in dayCount" :key="n" :value="n">{{ n }}일차</option>
            </select>
            <BaseButton size="sm" :loading="busy" :disabled="included.includes(day)"
              @click="emit('add', placeName)">{{ included.includes(day) ? '이미 추가됨' : '일정에 추가' }}</BaseButton>
          </div>
          <p v-if="error" class="error-text" role="alert">{{ error }}</p>
        </div>
      </template>
    </PlaceDetailCard>
  </dialog>
</template>

<style scoped>
.place-dialog {
  width: min(390px, calc(100vw - 32px));
  max-height: 88dvh;
  margin: auto;
  border: 0;
  padding: 0;
  border-radius: var(--radius-card);
  overscroll-behavior: contain;
}
.place-dialog::backdrop { background: var(--color-overlay); }
.trip-actions { width: 100%; font-size: var(--fs-small); color: var(--color-ink-soft); }
.trip-row { display: grid; grid-template-columns: 1fr 1.4fr; align-items: center; gap: 8px; margin: 8px 0; }
</style>
