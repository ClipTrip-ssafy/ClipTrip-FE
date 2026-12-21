<script setup lang="ts">
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import BaseButton from './BaseButton.vue'
import EmptyState from './EmptyState.vue'

defineProps<{ description: string }>()
const auth = useAuthStore()
const ui = useUiStore()
</script>

<template>
  <EmptyState v-if="auth.ready" title="로그인이 필요해요" :description="description">
    <BaseButton @click="ui.openLogin()">로그인</BaseButton>
  </EmptyState>
  <p v-else class="muted">불러오는 중…</p>
</template>

<style scoped>
.muted {
  color: var(--color-ink-soft);
}
</style>
