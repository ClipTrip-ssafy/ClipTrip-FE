<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import AnalysisResultModal from './components/AnalysisResultModal.vue'
import AppFooter from './components/AppFooter.vue'
import AppHeader from './components/AppHeader.vue'
import ChatBot from './components/chat/ChatBot.vue'
import HelpModal from './components/HelpModal.vue'
import LoginModal from './components/LoginModal.vue'
import MobileTabBar from './components/MobileTabBar.vue'
import ToastStack from './components/ToastStack.vue'
import { useAuthStore } from './stores/auth'

const auth = useAuthStore()
const route = useRoute()
const fullBleed = computed(() => route.meta.fullBleed === true)

onMounted(() => {
  // 로그인 콜백 화면은 스스로 로그인을 끝낸다.
  if (!location.pathname.startsWith('/auth/callback')) auth.restore()
})
</script>

<template>
  <AppHeader />
  <main class="main" :class="{ 'main--bleed': fullBleed }">
    <RouterView />
  </main>
  <AppFooter v-if="!fullBleed" />
  <MobileTabBar />
  <ChatBot />
  <LoginModal />
  <HelpModal />
  <AnalysisResultModal />
  <ToastStack />
</template>

<style scoped>
.main {
  min-height: calc(100vh - var(--header-h) - 204px);
}

.main--bleed {
  min-height: 0;
}

@media (max-width: 600px) {
  .main--bleed {
    padding-bottom: var(--tabbar-h);
  }
}
</style>
