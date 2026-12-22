<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref } from 'vue'

const date = defineModel<string>('date', { required: true })
const time = defineModel<string>('time', { required: true })
const panel = ref<'date' | 'time'>()
const root = ref<HTMLElement>()
const pad = (n: number) => String(n).padStart(2, '0')
// Use UTC fields on a shifted clock so the browser's local zone never changes a Korean visit date.
const clock = () => new Date(Date.now() + 9 * 3600000).toISOString()
const now = ref(clock())
const timer = window.setInterval(() => { now.value = clock() }, 15000)
onUnmounted(() => window.clearInterval(timer))
const today = computed(() => now.value.slice(0, 10))
const tomorrow = computed(() => new Date(Date.parse(today.value) + 86400000).toISOString().slice(0, 10))
const month = ref('')
const first = computed(() => new Date(month.value + '-01T00:00:00Z'))
const days = computed(() => {
  const end = new Date(first.value)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  return Array.from({ length: end.getUTCDate() }, (_, i) => month.value + '-' + pad(i + 1))
})
const label = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC' })
const hour = ref('')
const minute = ref('00')
const earliest = computed(() => date.value === today.value ? now.value.slice(11, 16) : '')
const unavailable = (value: string) => value <= earliest.value

async function show(which: 'date' | 'time') {
  now.value = clock()
  month.value = (date.value >= today.value ? date.value : today.value).slice(0, 7)
  hour.value = time.value.slice(0, 2)
  minute.value = time.value.slice(3) || '00'
  panel.value = which
  await nextTick()
  root.value?.scrollIntoView({ block: 'nearest' })
}

function move(step: number) {
  const target = new Date(first.value)
  target.setUTCMonth(target.getUTCMonth() + step)
  month.value = target.toISOString().slice(0, 7)
}

function chooseDate(day: string) {
  date.value = day
  if (unavailable(time.value)) time.value = ''
  void show('time')
}

function chooseTime(value: string) {
  time.value = value
  panel.value = undefined
}
</script>

<template>
  <div ref="root" class="picker" @keydown.esc="panel = undefined">
    <div class="split">
      <button type="button" :aria-expanded="panel === 'date'" @click="panel === 'date' ? panel = undefined : show('date')">
        <small>방문 날짜</small>{{ date ? label.format(new Date(date)) : '날짜 선택' }}
      </button>
      <button type="button" :aria-expanded="panel === 'time'" @click="panel === 'time' ? panel = undefined : show('time')">
        <small>방문 시간 · 한국</small>{{ time || '시간 선택' }}
      </button>
    </div>
    <section v-if="panel === 'date'" aria-label="방문 날짜 선택">
      <div class="bar">
        <button type="button" aria-label="이전 달" :disabled="month <= today.slice(0, 7)" @click="move(-1)">‹</button>
        <strong aria-live="polite">{{ month.slice(0, 4) }}년 {{ Number(month.slice(5)) }}월</strong>
        <button type="button" aria-label="다음 달" @click="move(1)">›</button>
      </div>
      <div class="calendar">
        <small v-for="day in '일월화수목금토'" :key="day">{{ day }}</small>
        <button v-for="(day, i) in days" :key="day" type="button" :aria-label="day"
          :style="i === 0 ? { gridColumnStart: first.getUTCDay() + 1 } : undefined"
          :disabled="day < today" :aria-pressed="day === date" :class="{ today: day === today }"
          @click="chooseDate(day)">{{ i + 1 }}</button>
      </div>
      <div class="split">
        <button type="button" @click="chooseDate(today)">오늘</button>
        <button type="button" @click="chooseDate(tomorrow)">내일</button>
      </div>
    </section>
    <section v-else-if="panel === 'time'" aria-label="방문 시간 선택">
      <template v-for="(start, name) in { 점심: 11, 저녁: 17 }" :key="name">
        <strong>{{ name }}</strong>
        <div class="slots">
          <button v-for="slot in Array.from({ length: 6 }, (_, i) => pad(start + Math.floor(i / 2)) + (i % 2 ? ':30' : ':00'))"
            :key="slot" type="button" :disabled="unavailable(slot)" :aria-pressed="time === slot"
            @click="chooseTime(slot)">{{ slot }}</button>
        </div>
      </template>
      <strong>직접 선택</strong>
      <div class="slots">
        <select v-model="hour" aria-label="시">
          <option disabled value="">시</option>
          <option v-for="h in 24" :key="h" :value="pad(h-1)" :disabled="unavailable(pad(h-1) + ':59')">{{ pad(h-1) }}시</option>
        </select>
        <select v-model="minute" aria-label="분">
          <option v-for="m in 60" :key="m" :value="pad(m-1)" :disabled="!!hour && unavailable(hour + ':' + pad(m-1))">{{ pad(m-1) }}분</option>
        </select>
        <button type="button" class="apply" :disabled="!hour || unavailable(hour + ':' + minute)" @click="chooseTime(hour + ':' + minute)">적용</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.picker { font-size: 14px; color: var(--color-deep); }
.split, .calendar, .slots { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
button, select { min-width: 0; border: 1px solid var(--color-border); background: white; border-radius: 10px; color: inherit; min-height: 36px; font: inherit; cursor: pointer; }
.picker > .split button { text-align: left; padding: 9px; font-weight: 700; }
small { display: block; color: var(--color-ink-soft); font-size: 12px; font-weight: 500; }
section { padding: 8px; margin-top: 6px; background: var(--color-library-bg); border-radius: 14px; }
.bar { display: flex; align-items: center; justify-content: space-between; }
.bar button { width: 36px; font-size: 22px; }
.calendar { grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; margin: 10px 0; text-align: center; }
.calendar button { background: transparent; border-color: transparent; padding: 0; }
.calendar .today { border-color: var(--color-primary); }
.slots { grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 5px 0 9px; }
button[aria-expanded=true], button:enabled:hover { background: var(--color-deep-tint); border-color: var(--color-primary); }
.picker button[aria-pressed=true], .picker .apply { color: white; background: var(--color-primary); }
button:disabled { opacity: .35; cursor: default; }
</style>
