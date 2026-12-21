<script setup lang="ts">
import { ref } from 'vue'
import navBookmarks from '../assets/icons/nav-bookmarks.svg'
import navHome from '../assets/icons/nav-home-active.svg'
import navMap from '../assets/icons/nav-map.svg'
import navTrips from '../assets/icons/nav-trips.svg'
import AppIcon from './AppIcon.vue'

/**
 * 헤더 가운데의 아이콘 독. 마우스가 가까운 아이콘일수록 커진다(macOS 독 방식).
 * 이름은 마우스를 올리거나 키보드로 옮겨 가면 아래에 툴팁으로 보인다.
 */
defineProps<{ active?: string }>()

const items = [
  { key: 'home', label: '홈', to: '/', icon: navHome },
  { key: 'trips', label: '내 일정', to: '/trips', icon: navTrips },
  { key: 'bookmarks', label: '북마크', to: '/bookmarks', icon: navBookmarks },
  { key: 'map', label: '지도', to: '/map', icon: navMap },
]

const BASE = 46 // 평소 크기
const MAX = 62 // 마우스 바로 아래일 때 크기
const RANGE = 120 // 이 거리(px) 안의 아이콘만 커진다

const sizes = ref(items.map(() => BASE))
const tiles = ref<HTMLElement[]>([])
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
let frame = 0

function onMove(e: MouseEvent) {
  if (reduceMotion) return
  const x = e.clientX
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    sizes.value = tiles.value.map((el) => {
      const r = el.getBoundingClientRect()
      const d = Math.abs(x - (r.left + r.width / 2))
      const t = Math.max(0, 1 - d / RANGE)
      return BASE + (MAX - BASE) * t * t * (3 - 2 * t) // 부드러운 곡선
    })
  })
}

function onLeave() {
  cancelAnimationFrame(frame)
  sizes.value = items.map(() => BASE)
}
</script>

<template>
  <nav class="dock" aria-label="주요 메뉴" @mousemove="onMove" @mouseleave="onLeave">
    <RouterLink
      v-for="(item, i) in items"
      :key="item.key"
      :to="item.to"
      class="dock__item"
      :class="{ 'is-active': active === item.key }"
      :aria-current="active === item.key ? 'page' : undefined"
      :aria-label="item.label"
    >
      <span
        ref="tiles"
        class="dock__tile"
        :style="{ width: `${sizes[i]}px`, height: `${sizes[i]}px` }"
      >
        <AppIcon
          :src="item.icon"
          :size="Math.round(sizes[i] * 0.48)"
          :color="active === item.key ? '#fff' : 'var(--color-deep)'"
        />
      </span>
      <span class="dock__tip" role="tooltip">{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.dock {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 64px;
}

.dock__item {
  position: relative;
  display: grid;
  place-items: center;
  border-radius: 12px;
}

.dock__tile {
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: var(--color-surface);
  box-shadow: inset 0 0 0 1px var(--color-border);
  transition:
    width 0.12s ease-out,
    height 0.12s ease-out,
    background-color 0.2s ease;
}

.dock__item.is-active .dock__tile {
  background: var(--color-primary);
  box-shadow: none;
}

.dock__tip {
  position: absolute;
  top: calc(100% + 6px);
  left: 50%;
  padding: 5px 9px;
  border-radius: 7px;
  background: var(--color-deep);
  color: #fff;
  font-size: 12px;
  line-height: 1.2;
  font-weight: 700;
  white-space: nowrap;
  opacity: 0;
  transform: translate(-50%, -4px);
  pointer-events: none;
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.dock__item:hover .dock__tip,
.dock__item:focus-visible .dock__tip {
  opacity: 1;
  transform: translate(-50%, 0);
}

.dock__item:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  .dock__tile,
  .dock__tip {
    transition: none;
  }
}
</style>
