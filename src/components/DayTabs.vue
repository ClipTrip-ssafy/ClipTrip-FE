<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<{ options: { value: string; label: string }[] }>()
const model = defineModel<string>({ required: true })
const root = ref<HTMLDivElement>()
const track = ref<HTMLDivElement>()
const width = ref(0)
const first = ref(true)
const last = ref(false)

// Reserve space for two 34px buttons only when the full row would overflow.
const capacity = computed(() => Math.max(1, Math.floor(width.value / 62)))
const overflow = computed(() => props.options.length > capacity.value)
const visible = computed(() => overflow.value
  ? Math.max(1, Math.floor((width.value - 68) / 62))
  : props.options.length)

function updateEdges() {
  const el = track.value
  if (!el) return
  first.value = el.scrollLeft <= 1
  last.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
}

function page(direction: number) {
  const el = track.value
  if (el) el.scrollBy({ left: direction * el.clientWidth })
}

function choose(value: string) {
  if (value === model.value) reveal()
  else model.value = value
}

function reveal() {
  const el = track.value
  if (!el) return
  const index = props.options.findIndex(option => option.value === model.value)
  const item = el.children[index] as HTMLElement | undefined
  if (item) {
    const left = item.offsetLeft
    const right = left + item.offsetWidth
    if (left < el.scrollLeft) el.scrollLeft = left
    else if (right > el.scrollLeft + el.clientWidth) el.scrollLeft = right - el.clientWidth
  }
  updateEdges()
}

const observer = new ResizeObserver(([entry]) => {
  if (!entry) return
  width.value = entry.contentRect.width
  void nextTick(reveal)
})
onMounted(() => {
  if (root.value) observer.observe(root.value)
})
onUnmounted(() => observer.disconnect())
watch([model, () => props.options], reveal, { flush: 'post' })
</script>

<template>
  <div ref="root" class="days" role="group" aria-label="일정 날짜">
    <button v-if="overflow" class="arrow" type="button" aria-label="이전 일차 보기" :disabled="first" @click="page(-1)">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
    </button>
    <div ref="track" class="track" :style="{ '--visible': visible }" @scroll="updateEdges">
      <button v-for="option in options" :key="option.value" class="day" type="button"
        :aria-pressed="option.value === model" @click="choose(option.value)">
        {{ option.label }}
      </button>
    </div>
    <button v-if="overflow" class="arrow" type="button" aria-label="다음 일차 보기" :disabled="last" @click="page(1)">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
    </button>
  </div>
</template>

<style scoped>
.days {
  display: flex;
  align-items: center;
  padding: 3px;
  border: 1px solid var(--color-border-filter);
  border-radius: 24px;
  min-width: 0;
}

.track {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}
.track::-webkit-scrollbar { display: none; }
@media (prefers-reduced-motion: no-preference) {
  .track { scroll-behavior: smooth; }
}

button {
  height: 38px;
  border: 0;
  border-radius: 20px;
  background: transparent;
  color: var(--color-ink);
  padding: 0;
}
button:focus-visible { outline: 2px solid var(--color-deep); outline-offset: -2px; }
button:enabled:hover { background: var(--color-tab-active-bg); }
.day {
  flex: 0 0 calc(100% / var(--visible));
  scroll-snap-align: start;
  white-space: nowrap;
  font-size: var(--fs-ui);
  font-weight: 700;
}
.day[aria-pressed=true], .day[aria-pressed=true]:hover { background: var(--color-primary); color: white; }
.arrow { display: grid; place-items: center; flex: 0 0 34px; color: var(--color-deep); }
.arrow:disabled { opacity: .25; cursor: default; }
.arrow svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
