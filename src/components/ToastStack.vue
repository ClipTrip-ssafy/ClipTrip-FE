<script setup lang="ts">
import { useUiStore } from '../stores/ui'

const ui = useUiStore()
</script>

<template>
  <div class="toasts" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <p v-for="t in ui.toasts" :key="t.id" class="toast" :class="`toast--${t.tone}`">{{ t.text }}</p>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed;
  left: 50%;
  bottom: 28px;
  z-index: 200;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  transform: translateX(-50%);
  pointer-events: none;
  width: min(480px, calc(100vw - 32px));
}

.toast {
  padding: 11px 16px;
  border-radius: 12px;
  background: var(--color-deep);
  color: #fff;
  font-size: var(--fs-ui);
  line-height: var(--lh-ui);
  box-shadow: 0 10px 30px rgba(23, 43, 39, 0.2);
  text-align: center;
}

.toast--error {
  background: var(--color-danger);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 600px) {
  .toasts {
    bottom: calc(var(--tabbar-h) + 16px);
  }
}
</style>
