<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import closeIcon from '../assets/icons/close.svg'
import AppIcon from './AppIcon.vue'

const props = withDefaults(defineProps<{ open: boolean; title: string; width?: number }>(), { width: 565 })
const emit = defineEmits<{ close: [] }>()

const dialog = ref<HTMLElement | null>(null)

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      document.addEventListener('keydown', onKey)
      document.body.style.overflow = 'hidden'
      await nextTick()
      dialog.value?.focus()
    } else {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="open" class="backdrop" @click.self="emit('close')">
        <section
          ref="dialog"
          class="modal"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
          :style="{ width: `min(${width}px, calc(100vw - 32px))` }"
        >
          <header class="modal__head">
            <h2 class="modal__title">{{ title }}</h2>
            <button type="button" class="modal__close" aria-label="닫기" @click="emit('close')">
              <AppIcon :src="closeIcon" :size="22" />
            </button>
          </header>
          <div class="modal__body">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="modal__foot">
            <slot name="footer" />
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 16px;
  background: var(--color-overlay);
}

.modal {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 32px);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-modal);
  outline: none;
}

.modal__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 24.7px 25px 10px;
}

.modal__title {
  font-size: var(--fs-modal-title);
  line-height: var(--lh-modal-title);
  font-weight: 700;
}

.modal__close {
  display: grid;
  place-items: center;
  width: 36px;
  height: 39.7px;
  margin-top: 0;
  margin-right: -11px;
  border: 0;
  background: transparent;
  border-radius: 8px;
}

.modal__close:hover {
  background: var(--color-subtle);
}

.modal__body {
  padding: 0 25px 25px;
  overflow-y: auto;
}

.modal__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 0 20px 20px;
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.15s;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

@media (max-width: 600px) {
  .modal__title {
    font-size: 22px;
    line-height: 32px;
  }

  .modal__head {
    padding: 18px 18px 8px;
  }

  .modal__body {
    padding: 0 18px 18px;
  }

  .modal__foot {
    padding: 0 18px 18px;
  }
}
</style>
