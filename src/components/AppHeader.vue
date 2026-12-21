<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import helpIcon from '../assets/icons/help.svg'
import logoIcon from '../assets/icons/logo.svg'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import AppIcon from './AppIcon.vue'
import BaseButton from './BaseButton.vue'

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()
const menuOpen = ref(false)

const links = [
  { key: 'home', label: '홈', to: '/' },
  { key: 'trips', label: '내 일정', to: '/trips' },
  { key: 'bookmarks', label: '북마크', to: '/bookmarks' },
  { key: 'map', label: '지도', to: '/map' },
]

const active = computed(() => route.meta.nav as string | undefined)

function onAccount() {
  if (!auth.loggedIn) ui.openLogin()
  else menuOpen.value = !menuOpen.value
}

async function onLogout() {
  menuOpen.value = false
  await auth.logout()
  ui.toast('로그아웃했어요.')
  router.push('/')
}
</script>

<template>
  <header class="header">
    <div class="header__inner container">
      <RouterLink to="/" class="logo" aria-label="여행편집 홈">
        <span class="logo__mark"><AppIcon :src="logoIcon" :size="22" /></span>
        <span class="logo__text">여행편집<span class="logo__dot">.</span></span>
      </RouterLink>

      <nav class="nav" aria-label="주요 메뉴">
        <RouterLink
          v-for="link in links"
          :key="link.key"
          :to="link.to"
          class="nav__link"
          :class="{ 'is-active': active === link.key }"
          :aria-current="active === link.key ? 'page' : undefined"
        >
          {{ link.label }}
        </RouterLink>
      </nav>

      <div class="actions">
        <button type="button" class="help" aria-label="사용 방법" @click="ui.helpOpen = true">
          <AppIcon :src="helpIcon" :size="22" />
        </button>
        <div class="account">
          <BaseButton
            variant="outline"
            :aria-expanded="auth.loggedIn ? menuOpen : undefined"
            aria-haspopup="menu"
            @click="onAccount"
          >
            {{ auth.loggedIn ? auth.displayName : '로그인' }}
          </BaseButton>
          <div v-if="menuOpen && auth.loggedIn" class="account__menu" role="menu" @mouseleave="menuOpen = false">
            <RouterLink to="/library" role="menuitem" class="account__item" @click="menuOpen = false">
              영상 보관함
            </RouterLink>
            <button type="button" role="menuitem" class="account__item" @click="onLogout">로그아웃</button>
          </div>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.header {
  position: sticky;
  top: 0;
  z-index: 50;
  height: var(--header-h);
  background: var(--color-bg);
}

.header__inner {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  height: 100%;
}

.logo {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  justify-self: start;
}

.logo__mark {
  display: grid;
  place-items: center;
  width: 35px;
  height: 35px;
  border-radius: var(--radius-button);
  background: var(--color-deep);
}

.logo__text {
  font-size: var(--fs-logo);
  line-height: var(--lh-logo);
  font-weight: 700;
  white-space: nowrap;
}

.logo__dot {
  color: var(--color-ink-logo-dot);
}

.nav {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 46.4px;
  padding: 4px;
  border-radius: 23.2px;
  background: var(--color-nav-bg);
}

.nav__link {
  display: inline-flex;
  align-items: center;
  height: 38.4px;
  padding: 0 15px;
  border-radius: 19.2px;
  font-size: var(--fs-ui);
  line-height: var(--lh-ui);
  font-weight: 700;
  white-space: nowrap;
}

.nav__link.is-active {
  background: var(--color-primary);
  color: #fff;
}

.actions {
  display: flex;
  align-items: center;
  gap: 12px;
  justify-self: end;
}

.help {
  display: grid;
  place-items: center;
  width: 36px;
  height: 39.7px;
  border: 0;
  border-radius: 8px;
  background: transparent;
}

.help:hover {
  background: var(--color-nav-bg);
}

.account {
  position: relative;
}

.account__menu {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  min-width: 150px;
  padding: 6px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
  box-shadow: 0 10px 30px rgba(23, 43, 39, 0.12);
}

.account__item {
  display: block;
  width: 100%;
  padding: 9px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  font-size: var(--fs-ui);
  font-weight: 700;
}

.account__item:hover {
  background: var(--color-subtle);
}

@media (max-width: 600px) {
  .header__inner {
    grid-template-columns: 1fr auto;
  }

  .nav {
    display: none;
  }
}
</style>
