<script setup lang="ts">
import { useUiStore } from '../stores/ui'
import BrandLogo from './BrandLogo.vue'

const ui = useUiStore()
const year = new Date().getFullYear()

const menu = [
  { to: '/', label: '홈' },
  { to: '/trips', label: '내 일정' },
  { to: '/bookmarks', label: '북마크' },
  { to: '/map', label: '지도' },
]
</script>

<template>
  <footer class="footer">
    <div class="footer__inner container">
      <div class="footer__brand">
        <RouterLink to="/" class="footer__logo" aria-label="ClipTrip 홈">
          <BrandLogo :size="28" />
        </RouterLink>
        <p class="footer__desc">유튜브 여행 영상 속 장소를 찾아 지도와 일정으로 정리해 드려요.</p>
      </div>

      <nav class="footer__col" aria-label="바닥글 메뉴">
        <p class="footer__head">서비스</p>
        <ul>
          <li v-for="m in menu" :key="m.to">
            <RouterLink :to="m.to" class="footer__link">{{ m.label }}</RouterLink>
          </li>
        </ul>
      </nav>

      <div class="footer__col">
        <p class="footer__head">도움말</p>
        <ul>
          <li><button type="button" class="footer__link" @click="ui.helpOpen = true">사용 방법</button></li>
        </ul>
      </div>
    </div>

    <div class="footer__bottom container">
      <small>© {{ year }} ClipTrip</small>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  border-top: 1px solid var(--color-border);
  background: var(--color-library-bg);
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
}

.footer__inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 140px 140px;
  gap: 32px;
  padding-block: 40px 28px;
}

.footer__logo {
  display: inline-flex;
  font-size: 13px;
  text-decoration: none;
}

.footer__desc {
  max-width: 34ch;
  margin-top: 10px;
  line-height: 1.6;
}

.footer__head {
  margin-bottom: 10px;
  color: var(--color-deep);
  font-weight: 700;
}

.footer__col ul {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.footer__link {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-decoration: none;
  cursor: pointer;
}

.footer__link:hover {
  color: var(--color-deep);
  text-decoration: underline;
}

.footer__link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
  border-radius: 2px;
}

.footer__bottom {
  padding-block: 16px 28px;
  border-top: 1px solid var(--color-border);
}

@media (max-width: 600px) {
  .footer__inner {
    grid-template-columns: 1fr 1fr;
    gap: 24px 16px;
    padding-block: 32px 20px;
  }

  .footer__brand {
    grid-column: 1 / -1;
  }

  .footer__bottom {
    padding-bottom: calc(var(--tabbar-h) + 24px);
  }
}
</style>
