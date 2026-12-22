<script setup lang="ts">
import { computed, ref } from 'vue'
import { todayIso } from '../utils/format'

const start = defineModel<string>('start', { required: true })
const end = defineModel<string>('end', { required: true })
const today = todayIso()
const month = ref(start.value.slice(0, 7))
const pickingEnd = ref(false)
const preview = ref('')
const weekdays = '일월화수목금토'
const first = computed(() => new Date(month.value + '-01'))
const duration = computed(() => (Date.parse(end.value) - Date.parse(start.value)) / 86400000 + 1)
const rangeEnd = computed(() => preview.value || end.value)
const monthLabel = computed(() => `${first.value.getUTCFullYear()}년 ${first.value.getUTCMonth() + 1}월`)

const dates = computed(() => {
  const last = new Date(first.value)
  last.setUTCMonth(last.getUTCMonth() + 1, 0)
  return Array.from({ length: last.getUTCDate() }, (_, i) =>
    month.value + '-' + String(i + 1).padStart(2, '0'))
})

function label(iso: string) {
  const date = new Date(iso)
  return `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일 (${weekdays[date.getUTCDay()]})`
}

function move(step: number) {
  const target = new Date(first.value)
  target.setUTCMonth(target.getUTCMonth() + step)
  month.value = target.toISOString().slice(0, 7)
  preview.value = ''
}

function edit(isEnd: boolean) {
  pickingEnd.value = isEnd
  month.value = (isEnd ? end.value : start.value).slice(0, 7)
  preview.value = ''
}

function tooLate(date: string) {
  return pickingEnd.value && Date.parse(date) - Date.parse(start.value) >= 30 * 86400000
}

function pick(date: string) {
  preview.value = ''
  if (!pickingEnd.value || date < start.value) {
    if (start.value === end.value || date > end.value || Date.parse(end.value) - Date.parse(date) >= 30 * 86400000) end.value = date
    start.value = date
    pickingEnd.value = true
  } else {
    end.value = date
    pickingEnd.value = false
  }
}
</script>

<template>
  <section aria-label="여행 기간" class="range">
    <div class="heading">
      <strong>여행 기간</strong>
      <span class="duration" aria-live="polite">{{ duration === 1 ? '당일 여행' : `${duration - 1}박 ${duration}일` }}</span>
    </div>
    <div class="fields">
      <button type="button" :aria-pressed="!pickingEnd" @click="edit(false)">
        <small>시작일</small>{{ label(start) }}
      </button>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-6-6 6 6-6 6" /></svg>
      <button type="button" :aria-pressed="pickingEnd" @click="edit(true)">
        <small>종료일</small>{{ label(end) }}
      </button>
    </div>

    <div class="calendar">
      <div class="toolbar">
        <button type="button" aria-label="이전 달" @click="move(-1)">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        </button>
        <strong aria-live="polite">{{ monthLabel }}</strong>
        <button type="button" aria-label="다음 달" @click="move(1)">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
        </button>
      </div>
      <div class="grid" @mouseleave="preview = ''">
        <span v-for="day in weekdays" :key="day" class="weekday">{{ day }}</span>
        <span v-for="n in first.getUTCDay()" :key="'space' + n" aria-hidden="true" />
        <button v-for="(date, i) in dates" :key="date" type="button" class="day"
          :class="{
            today: date === today,
            between: date > start && date < rangeEnd,
            from: date === start && start !== rangeEnd,
            to: date === rangeEnd && start !== rangeEnd,
            endpoint: date === start || date === rangeEnd,
          }"
          :aria-label="month.slice(0, 4) + '년 ' + label(date)"
          :aria-current="date === today ? 'date' : undefined"
          :aria-pressed="date >= start && date <= end"
          :disabled="tooLate(date)"
          @pointerenter="preview = $event.pointerType === 'mouse' && pickingEnd && date >= start && !tooLate(date) ? date : ''"
          @click="pick(date)">
          <span>{{ i + 1 }}</span>
        </button>
      </div>
    </div>
    <div class="hint">
      <span aria-live="polite">{{ pickingEnd ? '종료일을 선택하세요' : '시작일을 선택하세요' }} · 최대 30일</span>
      <button type="button" @click="month = today.slice(0, 7)">이번 달</button>
    </div>
  </section>
</template>

<style scoped>
.range { color: var(--color-deep); font-size: var(--fs-ui); }
.heading, .toolbar, .hint, .fields { display: flex; align-items: center; justify-content: space-between; }
.duration {
  background: var(--color-tab-active-bg);
  color: var(--color-primary-hover);
  border-radius: 20px;
  font-size: 12px;
  font-weight: 700;
  padding: 4px 10px;
}
button { background: none; color: inherit; font: inherit; border: 0; padding: 0; }
button:focus-visible { outline: 2px solid var(--color-deep); outline-offset: -2px; }
svg { stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; fill: none; }
.fields { gap: 8px; margin: 7px 0 10px; }
.fields svg { color: var(--color-border-strong); }
.fields button {
  flex: 1;
  padding: 9px 12px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  text-align: left;
  font-weight: 700;
}
.fields small { display: block; color: var(--color-ink-soft); font-size: 12px; font-weight: 500; margin-bottom: 3px; }
.fields [aria-pressed=true] { border-color: var(--color-primary); background: #f2faf7; }
.fields [aria-pressed=true] small { color: var(--color-primary); }
.calendar { border: 1px solid var(--color-border); border-radius: 16px; padding: 8px 10px 12px; }
.toolbar { padding: 0 2px; }
.toolbar button { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; }
.grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); text-align: center; row-gap: 3px; }
.weekday { font-size: 12px; font-weight: 600; line-height: 30px; color: var(--color-ink-soft); }
.grid > :nth-child(7n + 1) { color: #c15148; }
.grid > :nth-child(7n) { color: #36689b; }
.day { display: grid; place-items: center; border-radius: 20px; font-size: 14px; font-variant-numeric: tabular-nums; }
.day span { display: grid; place-items: center; width: min(36px, 100%); height: 36px; border-radius: 50%; }
.day.today span { box-shadow: inset 0 0 0 1px var(--color-primary); }
.day.between { background: var(--color-tab-active-bg); border-radius: 0; }
.day.from { background: linear-gradient(to right, transparent 50%, var(--color-tab-active-bg) 50%); }
.day.to { background: linear-gradient(to left, transparent 50%, var(--color-tab-active-bg) 50%); }
.day:nth-child(7n+1), .day:first-of-type { border-top-left-radius: 20px; border-bottom-left-radius: 20px; }
.day:nth-child(7n), .day:last-child { border-top-right-radius: 20px; border-bottom-right-radius: 20px; }
.day.endpoint span { background: var(--color-primary); color: white; font-weight: 700; }
.day:disabled { cursor: default; opacity: 0.3; }
@media (hover: hover) {
  .toolbar button:hover, .day:not(.endpoint):enabled:hover span { background: var(--color-deep-tint); }
}
.hint { color: var(--color-ink-soft); font-size: 12px; margin-top: 5px; }
.hint button { color: var(--color-primary); font-weight: 700; padding: 6px; }
@media (max-width: 400px) {
  .fields { gap: 4px; }
  .fields button { font-size: 13px; padding: 8px; }
  .calendar { padding-inline: 4px; }
}
</style>
