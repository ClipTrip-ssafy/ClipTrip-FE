<script setup lang="ts">
import { watch } from 'vue'
import EmptyState from '../components/EmptyState.vue'
import BaseButton from '../components/BaseButton.vue'
import LibrarySection from '../components/LibrarySection.vue'
import UrlForm from '../components/UrlForm.vue'
import { useAuthStore } from '../stores/auth'
import { useLibraryStore } from '../stores/library'
import { useUiStore } from '../stores/ui'

const auth = useAuthStore()
const library = useLibraryStore()
const ui = useUiStore()

watch(
  () => auth.loggedIn,
  (loggedIn) => loggedIn && library.load().catch(() => undefined),
  { immediate: true },
)
</script>

<template>
  <template v-if="auth.loggedIn">
    <div class="container library-top">
      <UrlForm />
    </div>
    <LibrarySection as="h1" />
  </template>
  <div v-else-if="auth.ready" class="container page">
    <EmptyState title="로그인이 필요해요" description="로그인하면 분석한 영상을 모아볼 수 있어요.">
      <BaseButton @click="ui.openLogin()">로그인</BaseButton>
    </EmptyState>
  </div>
</template>

<style scoped>
.library-top {
  padding: 24px 0 40px;
}
</style>
