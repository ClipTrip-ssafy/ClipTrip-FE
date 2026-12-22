<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { streamCall } from '../../api/callStream'
import { errorMessage } from '../../api/client'
import { reservationApi } from '../../api/endpoints'
import type { ReservationCall, ReservationDetail } from '../../api/types'
import { reservationStatusLabel } from '../../stores/reservations'
import { toOffsetDateTime } from '../../utils/timezone'
import BaseButton from '../BaseButton.vue'

const props = defineProps<{ id: string }>()
const emit = defineEmits<{ busy: [value: boolean]; update: [] }>()
const detail = ref<ReservationDetail>()
const latest = computed(() => detail.value?.calls.at(-1))
const error = ref('')
const busy = ref(false)
const live = ref(false)
const labels = { cancel: '취소', reschedule: '변경', retry: '재시도' }
const action = ref<keyof typeof labels>()
const date = ref('')
const time = ref('')
const size = ref(1)
let controller: AbortController | undefined
let timer: number | undefined
let disposed = false
let lastPayload = ''
let key = ''

function stop() {
  controller?.abort()
  window.clearTimeout(timer)
  live.value = false
}

onBeforeUnmount(() => {
  disposed = true
  stop()
  emit('busy', false)
})

function active(call: ReservationCall) {
  return ['PENDING', 'ACCEPTED', 'IN_PROGRESS'].includes(call.status)
}

async function load(attempt = 0) {
  stop()
  action.value = undefined
  error.value = ''
  controller = new AbortController()
  const { signal } = controller
  try {
    const result = await reservationApi.detail(props.id)
    if (signal.aborted) return
    detail.value = result
    const call = latest.value
    if (result.autoRetryAt && result.status === 'FAILED') {
      const wait = Date.parse(result.autoRetryAt) - Date.now()
      if (wait > -60000) timer = window.setTimeout(() => load(), Math.max(10000, wait + 3000))
    }
    if (!call || (!active(call) && !call.transcript.some(line => line.translationPending)
        && !(call.status === 'COMPLETED' && !call.analysisStatus))) return
    if (attempt > 2) {
      error.value = '실시간 연결이 끊겼어요. 새로고침으로 결과를 확인해 주세요.'
      return
    }
    await streamCall(props.id, call.callId, signal, event => {
      if (signal.aborted) return
      emit('update')
      live.value = true
      detail.value!.status = event.reservationStatus
      Object.assign(call, event.call)
    })
    if (signal.aborted) return
    live.value = false
    timer = window.setTimeout(() => load(attempt + 1), active(call) ? 2000 : 500)
  } catch (e) {
    if (signal.aborted) return
    live.value = false
    if (attempt < 2 && detail.value && !action.value) {
      timer = window.setTimeout(() => load(attempt + 1), 2000)
    } else error.value = errorMessage(e, '통화 내역을 불러오지 못했어요.')
  }
}

onMounted(() => load())

function prepare(type: keyof typeof labels) {
  const current = detail.value!
  stop()
  action.value = type
  date.value = current.visitAt.slice(0, 10)
  time.value = current.visitAt.slice(11, 16)
  size.value = current.partySize
  error.value = ''
}

async function submit() {
  const current = detail.value
  if (!current || !action.value || busy.value) return
  const changes: { newVisitAt?: string; newPartySize?: number } = {}
  if (action.value === 'reschedule') {
    const visitAt = toOffsetDateTime(date.value, time.value, current.timeZone)
    if (Date.parse(visitAt) <= Date.now()) {
      error.value = '미래 방문 시간을 선택해 주세요.'
      return
    }
    if (Date.parse(visitAt) !== Date.parse(current.visitAt)) changes.newVisitAt = visitAt
    if (size.value !== current.partySize) changes.newPartySize = size.value
    if (!Object.keys(changes).length) {
      error.value = '방문 시간이나 인원을 변경해 주세요.'
      return
    }
  }
  const payload = JSON.stringify([action.value, changes, latest.value?.callId])
  if (payload !== lastPayload) key = crypto.randomUUID()
  lastPayload = payload
  busy.value = true
  emit('busy', true)
  error.value = ''
  try {
    await reservationApi.action(props.id, action.value, key, action.value === 'reschedule' ? changes : undefined)
    if (disposed) return
    detail.value = undefined
    void load()
  } catch (e) {
    error.value = errorMessage(e, '발신 결과를 확인하지 못했어요. 예약 내역을 확인해 주세요.')
  } finally {
    busy.value = false
    if (!disposed) emit('busy', false)
  }
}
</script>

<template>
  <section class="call">
    <template v-if="detail">
      <strong>{{ detail.venueName }} · {{ reservationStatusLabel[detail.status] }}</strong>
      <p>{{ detail.visitAt.slice(0, 16).replace('T', ' ') }} · {{ detail.partySize }}명</p>
      <details v-for="call in detail.calls" :key="call.callId" :open="call === latest">
        <summary>
          {{ { BOOKING: '예약', RESCHEDULE: '변경', CANCELLATION: '취소' }[call.callType] }} 통화
          {{ { PENDING: '대기', ACCEPTED: '연결 중', IN_PROGRESS: '진행 중', COMPLETED: '종료', FAILED: '실패' }[call.status] }}
          <span v-if="live && call === latest && active(call)"> · 실시간</span>
        </summary>
        <div class="lines">
          <p v-for="(line, index) in call.transcript" :key="index" class="call__line"
            :class="line.role === 'agent' ? 'call__line--store' : 'call__line--me'">
            <span class="call__who">{{ line.role === 'agent' ? 'AI 비서' : '가게' }}</span>
            {{ line.text }}
            <span v-if="line.translationKo || line.translationPending" class="translation">
              {{ line.translationKo || '번역 중…' }}
            </span>
          </p>
          <p v-if="call.summary">{{ call.summary }}</p>
          <p v-if="call.failureMessage" class="call__foot">{{ call.failureMessage }}</p>
        </div>
      </details>
      <p v-if="detail.autoRetryAt">자동 재시도 예정 · {{ new Date(detail.autoRetryAt).toLocaleString('ko-KR') }}</p>
      <template v-if="!live && !action && Date.parse(detail.visitAt) > Date.now()">
        <div v-if="detail.status === 'CONFIRMED'" class="actions">
          <BaseButton size="xs" @click="prepare('reschedule')">시간·인원 변경</BaseButton>
          <BaseButton size="xs" variant="outline" @click="prepare('cancel')">예약 취소</BaseButton>
        </div>
        <BaseButton v-if="detail.status === 'FAILED' && !detail.autoRetryAt && latest?.callType === 'BOOKING'
          && ['NO_ANSWER', 'BUSY', 'VOICEMAIL'].includes(latest.failureCode ?? '')"
          size="xs" @click="prepare('retry')">다시 전화하기</BaseButton>
      </template>
      <form v-if="action" @submit.prevent="submit">
        <template v-if="action === 'reschedule'">
          <label>방문 날짜<input v-model="date" class="input" type="date" required /></label>
          <label>방문 시간<input v-model="time" class="input" type="time" required /></label>
          <label>인원<input v-model.number="size" class="input" type="number" required min="1" max="20" /></label>
        </template>
        <p>가게에 예약 {{ labels[action] }} 전화를 걸까요?</p>
        <div class="actions">
          <BaseButton size="xs" variant="outline" :disabled="busy" @click="action = undefined; error = ''">돌아가기</BaseButton>
          <BaseButton size="xs" type="submit" :loading="busy">{{ labels[action] }} 요청</BaseButton>
        </div>
      </form>
    </template>
    <p v-else-if="!error">예약 정보를 확인하고 있어요…</p>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
    <BaseButton v-if="!live && !busy && (detail || error)" variant="subtle" size="xs" @click="load()">새로고침</BaseButton>
  </section>
</template>

<style scoped>
.lines, form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}
.actions { display: flex; gap: 6px; flex-wrap: wrap; }
summary { cursor: pointer; color: var(--color-deep); font-weight: 700; }
.translation { display: block; margin-top: 4px; color: var(--color-ink-soft); }
.call {
  font-size: var(--fs-ui);
  overflow-wrap: anywhere;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 13px;
  border: 1px solid var(--color-call-border);
  border-radius: var(--radius-bubble);
  background: var(--color-surface);
}



.call__line {
  max-width: 86%;
  padding: 8px 11px;
  border-radius: var(--radius-button);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

.call__line--store {
  align-self: flex-end;
  background: var(--color-chat-reply);
}

.call__line--me {
  align-self: flex-start;
  background: var(--color-call-store);
}

.call__who {
  display: block;
  color: var(--color-ink-soft);
  font-size: var(--fs-micro);
  line-height: var(--lh-micro);
  font-weight: 700;
}

.call__foot {
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
}

</style>
