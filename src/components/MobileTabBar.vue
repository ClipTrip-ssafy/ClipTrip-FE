<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import navBookmarks from '../assets/icons/nav-bookmarks.svg'
import navHome from '../assets/icons/nav-home-active.svg'
import navMap from '../assets/icons/nav-map.svg'
import navTrips from '../assets/icons/nav-trips.svg'
import AppIcon from './AppIcon.vue'

/** 모바일(390px) 하단 내비게이션 */
const route = useRoute()
const active = computed(() => route.meta.nav as string | undefined)

const tabs = [
  { key: 'home', label: '홈', to: '/', icon: navHome },
  { key: 'trips', label: '내 일정', to: '/trips', icon: navTrips },
  { key: 'bookmarks', label: '북마크', to: '/bookmarks', icon: navBookmarks },
  { key: 'map', label: '지도', to: '/map', icon: navMap },
]
</script>

<template>
  <nav class="tabbar" aria-label="주요 메뉴">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.key"
      :to="tab.to"
      class="tabbar__item"
      :class="{ 'is-active': active === tab.key }"
      :aria-current="active === tab.key ? 'page' : undefined"
    >
      <span class="tabbar__glyph">
        <AppIcon
          :src="tab.icon"
          :size="19"
          :color="active === tab.key ? 'var(--color-primary)' : 'var(--color-ink)'"
        />
      </span>
      <span class="tabbar__label">{{ tab.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.tabbar {
  display: none;
}

@media (max-width: 600px) {
  .tabbar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 60;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    height: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
    padding: 8px 8px env(safe-area-inset-bottom);
    background: var(--color-surface);
    border-top: 1px solid var(--color-border);
  }
}

.tabbar__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  height: 50px;
}

.tabbar__glyph {
  display: grid;
  place-items: center;
  width: 40px;
  height: 26px;
  margin-top: 3.5px;
  border-radius: 13px;
}

.is-active .tabbar__glyph {
  background: var(--color-tab-active-bg);
}

.tabbar__label {
  font-size: var(--fs-micro);
  line-height: var(--lh-micro);
  font-weight: 700;
}

.is-active .tabbar__label {
  color: var(--color-primary);
}
</style>
