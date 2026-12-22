<script setup lang="ts">
import { onUnmounted, nextTick, reactive, ref, watch } from "vue";
import { errorMessage, isUnauthorized } from "../../api/client";
import { reservationApi, tripApi } from "../../api/endpoints";
import type { ReservationSummary, TripSummary } from "../../api/types";
import chatCloseIcon from "../../assets/icons/chat-close.svg";
import chatIcon from "../../assets/icons/chat.svg";
import { useAuthStore } from "../../stores/auth";
import { emptyDraft, languages, reservationStatusLabel } from "../../stores/reservations";
import { useUiStore } from "../../stores/ui";
import { toOffsetDateTime } from "../../utils/timezone";
import AppIcon from "../AppIcon.vue";
import BaseButton from "../BaseButton.vue";
import VisitPicker from "./VisitPicker.vue";
import ReservationDetail from "./ReservationDetail.vue";

const ui = useUiStore();
const auth = useAuthStore();
const page = ref<"welcome" | "form" | "review" | "history" | "detail">("welcome");
const draft = reactive(emptyDraft());
const formError = ref("");
const sending = ref(false);
const loading = ref(false);
const trips = ref<TripSummary[]>([]);
const records = ref<ReservationSummary[]>([]);
const cursor = ref<string | null>(null);
const selected = ref("");
function followCall() {
  const el = logEl.value;
  if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 80) {
    void nextTick(() => el.scrollTo({ top: el.scrollHeight }));
  }
}
const logEl = ref<HTMLElement | null>(null);
let version = 0;
let key = "";

watch(
  () => auth.me?.userId,
  () => {
    version++;
    records.value = [];
    trips.value = [];
    selected.value = "";
    formError.value = "";
    sending.value = loading.value = false;
    Object.assign(draft, emptyDraft());
    page.value = "welcome";
  },
  { flush: "sync" }
);

watch(page, async () => {
  await nextTick();
  logEl.value?.scrollTo({ top: 0 });
});

const tripError = ref("");
let tripRequest = 0;

async function reloadTrips() {
  if (!ui.chatOpen || page.value !== "form" || !auth.loggedIn) return;
  const current = version;
  const request = ++tripRequest;
  tripError.value = "";
  try {
    const items: TripSummary[] = [];
    let cursor: string | null = null;
    do {
      const result = await tripApi.list(cursor);
      if (current !== version || request !== tripRequest) return;
      items.push(...result.items);
      cursor = result.nextCursor;
    } while (cursor);
    trips.value = items;
    if (draft.tripId && !items.some((t) => t.tripId === draft.tripId)) {
      draft.tripId = "";
      tripError.value = "선택했던 일정이 없어 연결을 해제했어요.";
    }
  } catch {
    if (current === version && request === tripRequest)
      tripError.value = "일정을 불러오지 못했어요. 다시 시도해 주세요.";
  }
}

watch([() => ui.chatOpen, page], reloadTrips);
window.addEventListener("cliptrip:trips-changed", reloadTrips);
window.addEventListener("focus", reloadTrips);
onUnmounted(() => {
  window.removeEventListener("cliptrip:trips-changed", reloadTrips);
  window.removeEventListener("focus", reloadTrips);
});

function startBooking() {
  if (!auth.loggedIn) return ui.openLogin();
  if (sending.value) return;
  if (page.value === "form") return reloadTrips();
  version++;
  loading.value = false;
  formError.value = "";
  page.value = "form";
}

async function showHistory(more = false) {
  if (!auth.loggedIn) return ui.openLogin();
  if (sending.value) return;
  const current = ++version;
  page.value = "history";
  formError.value = "";
  loading.value = true;
  if (!more) {
    records.value = [];
    cursor.value = null;
  }
  try {
    const result = await reservationApi.list(cursor.value);
    if (current !== version) return;
    records.value.push(...result.items);
    cursor.value = result.nextCursor;
  } catch (e) {
    if (current === version) formError.value = errorMessage(e, "예약 내역을 불러오지 못했어요.");
  } finally {
    if (current === version) loading.value = false;
  }
}

function openDetail(id: string) {
  version++;
  loading.value = false;
  formError.value = "";
  selected.value = id;
  page.value = "detail";
}

function phone(input: string) {
  return input.replace(/[\s()-]/g, "").replace(/^\+82/, "0");
}

function validate(): string | null {
  if (!draft.venueName.trim()) return "가게 이름을 입력해 주세요.";
  if (!/^0(?:10\d{8}|70\d{8}|2\d{7,8}|[3-6]\d{8,9})$/.test(phone(draft.phoneNumber)))
    return "발신 가능한 가게 번호를 입력해 주세요.";
  if (draft.shareContact && !/^010\d{8}$/.test(phone(draft.contact)))
    return "예약자 휴대전화 번호를 확인해 주세요.";
  const size = Number(draft.partySize);
  if (!Number.isInteger(size) || size < 1 || size > 20) return "인원은 1~20명으로 입력해 주세요.";
  if (!draft.reservationName.trim()) return "예약자 이름을 입력해 주세요.";
  if (!draft.date || !draft.time) return "방문 날짜와 시간을 선택해 주세요.";
  const visitAt = Date.parse(toOffsetDateTime(draft.date, draft.time, "Asia/Seoul"));
  if (Number.isNaN(visitAt) || visitAt <= Date.now())
    return "지금 이후의 날짜와 시간을 골라주세요.";
  return null;
}

function review() {
  formError.value = validate() ?? "";
  if (formError.value) return;
  key = crypto.randomUUID();
  page.value = "review";
}

async function request() {
  if (!auth.loggedIn) return ui.openLogin();
  if (sending.value) return;
  const current = ++version;
  sending.value = true;
  formError.value = "";
  const timeZone = "Asia/Seoul";
  try {
    const res = await reservationApi.create(
      {
        venueName: draft.venueName.trim(),
        phoneNumber: phone(draft.phoneNumber),
        partySize: Number(draft.partySize),
        visitAt: toOffsetDateTime(draft.date, draft.time, timeZone),
        timeZone,
        callLanguage: draft.callLanguage,
        reservationName: draft.reservationName.trim(),
        requests: draft.requests.trim() || undefined,
        tripId: draft.tripId || undefined,
        shareReservationPhoneNumber: draft.shareContact,
        reservationPhoneNumber: draft.shareContact ? phone(draft.contact) : undefined
      },
      key
    );
    if (current !== version) return;
    Object.assign(draft, emptyDraft());
    sending.value = false;
    openDetail(res.reservationId);
  } catch (e) {
    if (current !== version) return;
    if (isUnauthorized(e)) ui.openLogin();
    formError.value = errorMessage(
      e,
      "요청 결과를 확인하지 못했어요. 예약 내역을 먼저 확인해 주세요."
    );
  } finally {
    if (current === version) sending.value = false;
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
        <p v-if="page === 'welcome'" class="bubble bubble--bot">
          안녕하세요. 전화 예약을 도와드려요.
        </p>
        <form
          v-else-if="page === 'form'"
          class="bubble bubble--bot form"
          novalidate
          @submit.prevent="review"
        >
          <p>가게에 AI가 대신 전화해요. 날짜와 시간은 한국 기준이에요.</p>
          <label class="form__field">
            <span class="field-label">가게 이름</span>
            <input v-model="draft.venueName" class="input" maxlength="100" />
          </label>
          <label class="form__field">
            <span class="field-label">가게 전화번호</span>
            <input
              v-model="draft.phoneNumber"
              class="input"
              type="tel"
              placeholder="예: 02-1234-5678"
            />
          </label>
          <div class="form__row">
            <label class="form__field">
              <span class="field-label">인원</span>
              <input
                v-model="draft.partySize"
                class="input"
                type="number"
                min="1"
                max="20"
                inputmode="numeric"
              />
            </label>
            <label class="form__field">
              <span class="field-label">예약자 이름</span>
              <input v-model="draft.reservationName" class="input" maxlength="50" />
            </label>
          </div>
          <VisitPicker v-model:date="draft.date" v-model:time="draft.time" />
          <label class="form__field">
            <span class="field-label">요청사항 (선택)</span>
            <input
              v-model="draft.requests"
              class="input"
              maxlength="300"
              placeholder="예: 유아 의자 1개"
            />
          </label>
          <label class="form__field">
            <span class="field-label">통화 언어</span>
            <select v-model="draft.callLanguage" class="input">
              <option v-for="(label, code) in languages" :key="code" :value="code">
                {{ label }}
              </option>
            </select>
          </label>
          <div class="form__field">
            <div class="trip-heading">
              <label for="booking-trip" class="field-label">여행 일정 연결 (선택)</label>
              <button type="button" @click="reloadTrips">새로고침</button>
            </div>
            <select id="booking-trip" v-model="draft.tripId" class="input">
              <option value="">연결하지 않음</option>
              <option v-for="trip in trips" :key="trip.tripId" :value="trip.tripId">
                {{ trip.title }} · {{ trip.startDate }} ~ {{ trip.endDate }}
              </option>
            </select>
            <p v-if="tripError" class="error-text" role="status">{{ tripError }}</p>
          </div>
          <label
            ><input v-model="draft.shareContact" type="checkbox" /> 가게에 예약자 연락처 전달 동의
            (선택)</label
          >
          <input
            v-if="draft.shareContact"
            v-model="draft.contact"
            type="tel"
            class="input"
            aria-label="예약자 연락처"
            placeholder="010-1234-5678"
          />
          <p v-if="formError" class="error-text" role="alert">{{ formError }}</p>
          <BaseButton type="submit" block>예약 내용 확인</BaseButton>
        </form>

        <template v-else-if="page === 'review'">
          <dl class="bubble bubble--user summary">
            <div>
              <dt>가게</dt>
              <dd>{{ draft.venueName }}</dd>
            </div>
            <div>
              <dt>전화</dt>
              <dd>{{ draft.phoneNumber }}</dd>
            </div>
            <div>
              <dt>일시</dt>
              <dd>{{ draft.date }} {{ draft.time }}</dd>
            </div>
            <div>
              <dt>인원</dt>
              <dd>{{ draft.partySize }}명</dd>
            </div>
            <div>
              <dt>예약자</dt>
              <dd>{{ draft.reservationName }}</dd>
            </div>
            <div v-if="draft.requests">
              <dt>요청</dt>
              <dd>{{ draft.requests }}</dd>
            </div>
            <div>
              <dt>언어</dt>
              <dd>{{ languages[draft.callLanguage] }}</dd>
            </div>
            <div v-if="draft.tripId">
              <dt>여행</dt>
              <dd>{{ trips.find((t) => t.tripId === draft.tripId)?.title }}</dd>
            </div>
            <div v-if="draft.shareContact">
              <dt>연락처</dt>
              <dd>{{ draft.contact }}</dd>
            </div>
          </dl>

          <p class="bubble bubble--bot">이 내용으로 가게에 전화할까요?</p>
          <div class="confirm">
            <BaseButton size="xs" variant="outline" :disabled="sending" @click="startBooking"
              >수정</BaseButton
            >
            <BaseButton size="xs" :loading="sending" @click="request">예약 요청</BaseButton>
          </div>
        </template>
        <ReservationDetail
          v-else-if="page === 'detail'"
          :id="selected"
          @busy="sending = $event"
          @update="followCall"
        />
        <div v-else class="bubble bubble--bot history">
          <p class="history__title">예약 내역</p>
          <p v-if="!loading && !formError && !records.length" class="history__empty">
            아직 요청한 예약이 없어요.
          </p>
          <ul class="history__list">
            <li v-for="r in records" :key="r.reservationId" class="history__row">
              <div>
                <p class="history__venue">{{ r.venueName }}</p>
                <p class="history__when">
                  {{ r.visitAt.slice(0, 16).replace("T", " ") }} · {{ r.partySize }}명
                </p>
                <p class="history__status">{{ reservationStatusLabel[r.status] }}</p>
              </div>
              <BaseButton variant="subtle" size="xs" @click="openDetail(r.reservationId)"
                >상세</BaseButton
              >
            </li>
          </ul>
          <p v-if="loading">불러오는 중…</p>
          <BaseButton v-else-if="cursor" size="xs" variant="outline" @click="showHistory(true)"
            >더 보기</BaseButton
          >
        </div>
        <p v-if="formError && page !== 'form'" role="alert" class="error-text">{{ formError }}</p>
      </div>

      <footer class="chat__menu">
        <BaseButton variant="chat" size="sm" :disabled="sending" @click="startBooking"
          >예약하기</BaseButton
        >
        <BaseButton variant="chat-outline" size="sm" :disabled="sending" @click="showHistory()"
          >예약내역</BaseButton
        >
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

.trip-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.trip-heading button {
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font-size: 13px;
  padding: 6px;
  cursor: pointer;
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
