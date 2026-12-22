<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { errorMessage } from '../api/client'
import BaseButton from './BaseButton.vue'
import BaseModal from './BaseModal.vue'

export interface DialogAction {
  title: string
  message: string
  button: string
  initialName?: string
  run: (value: string) => Promise<void>
}

const props = defineProps<{ action: DialogAction }>()
const emit = defineEmits<{ close: [] }>()
const input = ref<HTMLInputElement>()
const value = ref(props.action.initialName ?? '')
const editing = props.action.initialName !== undefined
const invalid = computed(() => editing && (!value.value.trim() || value.value.trim() === props.action.initialName))
const busy = ref(false)
const error = ref('')
const trigger = document.activeElement

onMounted(async () => {
  await nextTick()
  input.value?.select()
})
onUnmounted(() => {
  if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
})

async function submit() {
  if (busy.value || invalid.value) return
  busy.value = true
  error.value = ''
  try {
    await props.action.run(value.value.trim())
    emit('close')
  } catch (e) {
    error.value = errorMessage(e, '요청을 처리하지 못했어요. 다시 시도해 주세요.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <BaseModal open :title="action.title" :width="400" @close="!busy && emit('close')">
    <form @submit.prevent="submit">
      <label v-if="editing" class="field-label">
        {{ action.message }}
        <input ref="input" v-model="value" class="input" maxlength="50" :disabled="busy" />
      </label>
      <p v-else class="message">{{ action.message }}</p>
      <p v-if="error" class="error-text" role="alert">{{ error }}</p>
      <div class="actions">
        <BaseButton variant="outline" :disabled="busy" @click="emit('close')">취소</BaseButton>
        <BaseButton type="submit" :variant="editing ? 'primary' : 'danger'" :disabled="invalid" :loading="busy">
          {{ action.button }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>

<style scoped>
.message { white-space: pre-line; color: var(--color-ink-soft); line-height: 1.6; overflow-wrap: anywhere; }
.input, .error-text { margin-top: 8px; }
.actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 24px; }
</style>
