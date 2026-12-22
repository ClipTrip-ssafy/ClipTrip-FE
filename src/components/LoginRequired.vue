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
  <div v-else class="pending" aria-busy="true" aria-label="불러오는 중">
    <span v-for="n in 3" :key="n" class="skel pending__card" />
  </div>
</template>

<style scoped>
.pending {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.pending__card {
  height: 140px;
  border-radius: var(--radius-card);
}

@media (max-width: 700px) {
  .pending {
    grid-template-columns: minmax(0, 1fr);
  }
}

.muted {
  color: var(--color-ink-soft);
}
</style>
