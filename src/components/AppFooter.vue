<script setup lang="ts">
import { useRouter } from 'vue-router'
import BaseButton from './BaseButton.vue'

const router = useRouter()

async function focusUrlInput() {
  if (router.currentRoute.value.path !== '/') await router.push('/')
  window.scrollTo({ top: 0, behavior: 'smooth' })
  window.setTimeout(() => document.getElementById('video-url')?.focus(), 350)
}
</script>

<template>
  <footer class="footer">
    <div class="footer__inner container">
      <div>
        <p class="footer__title">다음 여행을 편집해 보세요.</p>
        <p class="footer__sub">영상 속 한 장면에서 시작하는 나만의 일정.</p>
      </div>
      <BaseButton variant="light" @click="focusUrlInput">영상 링크 넣기</BaseButton>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  background: var(--color-deep);
  color: #fff;
}

.footer__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  min-height: 204px;
  padding-block: 56px;
}

.footer__title {
  font-size: var(--fs-footer);
  line-height: var(--lh-footer);
  font-weight: 700;
}

.footer__sub {
  margin-top: 4px;
  color: var(--color-on-deep-soft);
  font-size: var(--fs-body);
  line-height: var(--lh-body);
}

@media (max-width: 600px) {
  .footer__inner {
    flex-direction: column;
    align-items: flex-start;
    padding-block: 40px calc(var(--tabbar-h) + 48px);
  }
}
</style>
