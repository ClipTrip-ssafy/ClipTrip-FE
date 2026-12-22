<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import helpIcon from '../assets/icons/help.svg'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import AppIcon from './AppIcon.vue'
import BaseButton from './BaseButton.vue'
import BrandLogo from './BrandLogo.vue'
import HeaderDock from './HeaderDock.vue'

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()
const menuOpen = ref(false)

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
      <RouterLink to="/" class="logo" aria-label="ClipTrip 홈">
        <BrandLogo animated />
      </RouterLink>

      <HeaderDock class="nav" :active="active" />

      <div class="actions">
        <button type="button" class="help" aria-label="사용 방법" @click="ui.helpOpen = true">
          <AppIcon :src="helpIcon" :size="22" />
        </button>
        <!-- 새로고침 직후 로그인 상태를 되살리는 동안에는 「로그인」 대신 자리만 표시해 깜빡임을 막는다 -->
        <span v-if="!auth.ready" class="account__pending" role="status" aria-label="로그인 상태 확인 중" />
        <div v-else class="account">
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
  justify-self: start;
  font-size: 16px;
  text-decoration: none;
}

.logo:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 4px;
  border-radius: 8px;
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
  transition:
    transform 0.15s ease,
    background-color 0.15s ease;
}

.help:hover {
  background: var(--color-nav-bg);
}

/* 메뉴 아이콘처럼: 마우스를 올리면 커지고, 누르면 살짝 눌린다 (마우스가 있는 기기에서만) */
@media (hover: hover) {
  .help:hover {
    transform: scale(1.15);
  }
}

.help:active {
  transform: scale(0.9);
}

@media (prefers-reduced-motion: reduce) {
  .help,
  .help:hover,
  .help:active {
    transform: none;
    transition: none;
  }
}

.account {
  position: relative;
}

.account__pending {
  display: block;
  width: 92px;
  height: 40px;
  border-radius: var(--radius-button);
  background: linear-gradient(90deg, var(--color-nav-bg) 0%, #ebe9e2 50%, var(--color-nav-bg) 100%);
  background-size: 200% 100%;
  animation: account-shimmer 1.2s ease-in-out infinite;
}

@keyframes account-shimmer {
  to {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .account__pending {
    animation: none;
  }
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
