<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { errorMessage, isUnauthorized } from '../../api/client'
import { reservationApi } from '../../api/endpoints'
import chatCloseIcon from '../../assets/icons/chat-close.svg'
import chatIcon from '../../assets/icons/chat.svg'
import { useAuthStore } from '../../stores/auth'
import {
  emptyDraft,
  reservationStatusLabel,
  useReservationStore,
  type BookingDraft,
  type BookingRecord,
} from '../../stores/reservations'
import { useUiStore } from '../../stores/ui'
import { timeZoneForPhone, toOffsetDateTime } from '../../utils/timezone'
import AppIcon from '../AppIcon.vue'
import BaseButton from '../BaseButton.vue'

/** 08~10 · 전화 예약 챗봇 */
type Entry =
  | { kind: 'bot'; text: string }
  | { kind: 'user'; text: string }
  | { kind: 'form' }
  | { kind: 'summary'; draft: BookingDraft }
  | { kind: 'confirm' }
  | { kind: 'call'; record: BookingRecord }
  | { kind: 'history' }

const ui = useUiStore()
const auth = useAuthStore()
const reservations = useReservationStore()

const log = ref<Entry[]>([{ kind: 'bot', text: '안녕하세요. 전화 예약을 도와드려요.' }])
const draft = reactive<BookingDraft>(emptyDraft())
const formError = ref<string | null>(null)
const sending = ref(false)
const logEl = ref<HTMLElement | null>(null)

const formActive = computed(() => log.value.at(-1)?.kind === 'form')
const confirmActive = computed(() => log.value.at(-1)?.kind === 'confirm')

watch(
  () => log.value.length,
  async () => {
    await nextTick()
    logEl.value?.scrollTo({ top: logEl.value.scrollHeight, behavior: 'smooth' })
  },
)

function push(...entries: Entry[]) {
  log.value.push(...entries)
}

function startBooking() {
  if (formActive.value) return
  formError.value = null
  push({ kind: 'user', text: '예약하기' }, { kind: 'form' })
}

function showHistory() {
  push({ kind: 'user', text: '예약내역' }, { kind: 'history' })
}

function validate(): string | null {
  if (!draft.venueName.trim()) return '가게 이름을 입력해 주세요.'
  if (!/^\+?[\d\s-]{6,20}$/.test(draft.phoneNumber.trim())) return '가게 전화번호를 확인해 주세요.'
  const size = Number(draft.partySize)
  if (!Number.isInteger(size) || size < 1 || size > 20) return '인원은 1~20명으로 입력해 주세요.'
  if (!draft.reservationName.trim()) return '예약자 이름을 입력해 주세요.'
  if (!draft.date || !draft.time) return '현지 날짜와 시간을 선택해 주세요.'
  const visitAt = Date.parse(toOffsetDateTime(draft.date, draft.time, timeZoneForPhone(draft.phoneNumber)))
  if (Number.isNaN(visitAt) || visitAt <= Date.now()) return '지금 이후의 날짜와 시간을 골라주세요.'
  return null
}

function review() {
  formError.value = validate()
  if (formError.value) return
  log.value.pop()
  push({ kind: 'summary', draft: { ...draft } }, { kind: 'bot', text: '이 내용으로 예약을 요청할까요?' }, { kind: 'confirm' })
}

function edit() {
  log.value.pop()
  push({ kind: 'form' })
}

async function request() {
  if (!auth.loggedIn) {
    ui.openLogin()
    return
  }
  sending.value = true
  const timeZone = timeZoneForPhone(draft.phoneNumber)
  try {
    const res = await reservationApi.create(
      {
        venueName: draft.venueName.trim(),
        phoneNumber: draft.phoneNumber.replace(/[\s-]/g, ''),
        partySize: Number(draft.partySize),
        visitAt: toOffsetDateTime(draft.date, draft.time, timeZone),
        timeZone,
        callLanguage: 'ko',
        reservationName: draft.reservationName.trim(),
        requests: draft.requests.trim() || undefined,
      },
      crypto.randomUUID(),
    )
    const record: BookingRecord = {
      reservationId: res.reservationId,
      status: res.status,
      callId: res.callId,
      venueName: draft.venueName.trim(),
      date: draft.date,
      time: draft.time,
      partySize: Number(draft.partySize),
      requestedAt: new Date().toISOString(),
    }
    reservations.add(record)
    log.value.pop()
    push({ kind: 'user', text: '예약 요청' }, { kind: 'call', record })
    Object.assign(draft, emptyDraft())
  } catch (e) {
    if (isUnauthorized(e)) ui.openLogin()
    else push({ kind: 'bot', text: errorMessage(e, '예약을 요청하지 못했어요. 잠시 후 다시 시도해 주세요.') })
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <button
    type="button"
    class="launcher"
    :class="{ 'is-open': ui.chatOpen }"
    :aria-label="ui.chatOpen ? '예약 상담 닫기' : '예약 상담 열기'"
    :aria-expanded="ui.chatOpen"
    @click="ui.chatOpen = !ui.chatOpen"
  >
    <AppIcon :src="ui.chatOpen ? chatCloseIcon : chatIcon" :size="26" />
  </button>

  <Transition name="chat">
    <section v-if="ui.chatOpen" class="chat" role="dialog" aria-label="전화 예약 상담">
      <header class="chat__mobile-head">
        <button type="button" class="chat__back" @click="ui.chatOpen = false">← 뒤로</button>
        <span class="chat__head-title">전화 예약</span>
      </header>

      <div ref="logEl" class="chat__log" aria-live="polite">
        <template v-for="(entry, i) in log" :key="i">
          <p v-if="entry.kind === 'bot'" class="bubble bubble--bot">{{ entry.text }}</p>
          <p v-else-if="entry.kind === 'user'" class="bubble bubble--user">{{ entry.text }}</p>

          <form v-else-if="entry.kind === 'form'" class="bubble bubble--bot form" novalidate @submit.prevent="review">
            <p>예약 정보를 알려주세요. 해외 가게는 전화번호에 국가번호도 넣어주세요.</p>
            <label class="form__field">
              <span class="field-label">가게 이름</span>
              <input v-model="draft.venueName" class="input" maxlength="100" />
            </label>
            <label class="form__field">
              <span class="field-label">가게 전화번호</span>
              <input v-model="draft.phoneNumber" class="input" type="tel" placeholder="예: +81 3-1234-5678" />
            </label>
            <div class="form__row">
              <label class="form__field">
                <span class="field-label">인원</span>
                <input v-model="draft.partySize" class="input" type="number" min="1" max="20" inputmode="numeric" />
              </label>
              <label class="form__field">
                <span class="field-label">예약자 이름</span>
                <input v-model="draft.reservationName" class="input" maxlength="50" />
              </label>
            </div>
            <div class="form__row">
              <label class="form__field">
                <span class="field-label">현지 날짜</span>
                <input v-model="draft.date" class="input" type="date" />
              </label>
              <label class="form__field">
                <span class="field-label">현지 시간</span>
                <input v-model="draft.time" class="input" type="time" />
              </label>
            </div>
            <label class="form__field">
              <span class="field-label">요청사항 (선택)</span>
              <input v-model="draft.requests" class="input" maxlength="300" placeholder="예: 유아 의자 1개" />
            </label>
            <p v-if="formError" class="error-text" role="alert">{{ formError }}</p>
            <BaseButton type="submit" block>예약 내용 확인</BaseButton>
          </form>

          <dl v-else-if="entry.kind === 'summary'" class="bubble bubble--user summary">
            <div><dt>가게</dt><dd>{{ entry.draft.venueName }}</dd></div>
            <div><dt>전화</dt><dd>{{ entry.draft.phoneNumber }}</dd></div>
            <div><dt>일시</dt><dd>{{ entry.draft.date }} {{ entry.draft.time }}</dd></div>
            <div><dt>인원</dt><dd>{{ entry.draft.partySize }}명</dd></div>
            <div><dt>예약자</dt><dd>{{ entry.draft.reservationName }}</dd></div>
            <div v-if="entry.draft.requests"><dt>요청</dt><dd>{{ entry.draft.requests }}</dd></div>
          </dl>

          <div v-else-if="entry.kind === 'confirm'" class="confirm">
            <BaseButton size="xs" variant="outline" :disabled="!confirmActive || sending" @click="edit">수정</BaseButton>
            <BaseButton size="xs" :loading="sending" :disabled="!confirmActive" @click="request">예약 요청</BaseButton>
          </div>

          <div v-else-if="entry.kind === 'call'" class="call">
            <p class="call__title">전화 예약 요청</p>
            <p class="call__line call__line--store">
              <span class="call__who">ClipTrip</span>
              {{ entry.record.venueName }}에 {{ entry.record.date }} {{ entry.record.time }}, {{ entry.record.partySize }}명
              예약 전화를 요청했어요.
            </p>
            <p class="call__line call__line--me">
              <span class="call__who">안내</span>
              AI가 현지 언어로 가게에 전화해요. 통화 결과는 몇 분 뒤 확정돼요.
            </p>
            <p class="call__foot">{{ reservationStatusLabel[entry.record.status] }}</p>
          </div>

          <div v-else-if="entry.kind === 'history'" class="bubble bubble--bot history">
            <p class="history__title">예약 내역</p>
            <p v-if="!reservations.records.length" class="history__empty">아직 요청한 예약이 없어요.</p>
            <ul v-else class="history__list">
              <li v-for="r in reservations.records" :key="r.reservationId" class="history__row">
                <div>
                  <p class="history__venue">{{ r.venueName }}</p>
                  <p class="history__when">{{ r.date }} {{ r.time }} · {{ r.partySize }}명</p>
                  <p class="history__status">{{ reservationStatusLabel[r.status] }}</p>
                </div>
                <BaseButton variant="subtle" disabled title="예약 취소는 아직 지원하지 않아요">취소</BaseButton>
              </li>
            </ul>
          </div>
        </template>
      </div>

      <footer class="chat__menu">
        <BaseButton variant="chat" size="sm" @click="startBooking">예약하기</BaseButton>
        <BaseButton variant="chat-outline" size="sm" @click="showHistory">예약내역</BaseButton>
      </footer>
    </section>
  </Transition>
</template>

<style scoped>
.launcher {
  position: fixed;
  right: 32px;
  bottom: 32px;
  z-index: 80;
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  border: 0;
  border-radius: var(--radius-launcher);
  background: var(--color-deep);
  box-shadow: 0 10px 28px rgba(23, 43, 39, 0.25);
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}

/* 메뉴 아이콘처럼: 마우스를 올리면 커지고, 누르면 살짝 눌린다 (마우스가 있는 기기에서만) */
@media (hover: hover) {
  .launcher:hover {
    transform: scale(1.1);
    box-shadow: 0 14px 32px rgba(23, 43, 39, 0.3);
  }
}

.launcher:active {
  transform: scale(0.92);
}

@media (prefers-reduced-motion: reduce) {
  .launcher,
  .launcher:hover,
  .launcher:active {
    transform: none;
    transition: none;
  }
}

.chat {
  position: fixed;
  right: 32px;
  bottom: 104px;
  z-index: 80;
  display: flex;
  flex-direction: column;
  width: 460px;
  height: min(640px, calc(100vh - 140px));
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-modal);
  background: var(--color-surface);
  box-shadow: 0 20px 50px rgba(23, 43, 39, 0.18);
}

.chat__mobile-head {
  display: none;
}

.chat__log {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px;
  overflow-y: auto;
  background: var(--color-chat-log);
  scrollbar-color: var(--color-scroll-marker) transparent;
}

.bubble {
  max-width: 88%;
  padding: 10px 13px;
  border-radius: var(--radius-bubble);
  font-size: var(--fs-ui);
  line-height: var(--lh-ui);
}

.bubble--bot {
  align-self: flex-start;
  border: 1px solid var(--color-chat-border);
  background: var(--color-surface);
}

.bubble--user {
  align-self: flex-end;
  background: var(--color-chat-reply);
  color: var(--color-deep);
}

.form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 398px;
  max-width: 100%;
  padding: 14px;
}

.form__field {
  display: block;
  min-width: 0;
}

.form__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.summary {
  display: grid;
  gap: 4px;
  margin: 0;
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

.summary div {
  display: flex;
  gap: 12px;
}

.summary dt {
  flex: none;
  width: 40px;
  color: var(--color-ink-soft);
}

.summary dd {
  margin: 0;
  font-weight: 700;
}

.confirm {
  display: flex;
  gap: 6px;
  margin-top: -4px;
}

.call {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 13px;
  border: 1px solid var(--color-call-border);
  border-radius: var(--radius-bubble);
  background: var(--color-surface);
}

.call__title {
  color: var(--color-deep);
  font-size: var(--fs-small);
  font-weight: 700;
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

.history {
  width: 100%;
  max-width: 100%;
}

.history__title {
  font-weight: 700;
}

.history__empty {
  margin-top: 4px;
  color: var(--color-ink-soft);
}

.history__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.history__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--color-chat-border);
}

.history__venue {
  font-size: var(--fs-small);
  font-weight: 700;
}

.history__when {
  font-size: var(--fs-ui);
}

.history__status {
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
}

.chat__menu {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 55px;
  padding: 0 14px;
  border-top: 1px solid var(--color-chat-border);
  background: var(--color-surface);
}

.chat-enter-active,
.chat-leave-active {
  transition:
    opacity 0.18s,
    transform 0.18s;
}

.chat-enter-from,
.chat-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

@media (max-width: 600px) {
  .launcher {
    right: 16px;
    bottom: calc(var(--tabbar-h) + 16px);
    width: 54px;
    height: 54px;
  }

  .launcher.is-open {
    display: none;
  }

  .chat {
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    border-radius: 0;
    z-index: 90;
  }

  .chat__mobile-head {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 56px;
    padding: 0 12px;
    border-bottom: 1px solid var(--color-chat-border);
  }

  .chat__back {
    border: 0;
    background: transparent;
    font-size: var(--fs-ui);
    font-weight: 700;
    color: var(--color-deep);
  }

  .chat__head-title {
    font-weight: 700;
  }

  .chat__menu {
    padding-bottom: env(safe-area-inset-bottom);
  }
}
</style>
