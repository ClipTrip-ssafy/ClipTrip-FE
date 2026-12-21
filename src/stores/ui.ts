import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Toast {
  id: number
  text: string
  tone: 'info' | 'error'
}

/** 화면 어디서나 여는 모달·챗봇·알림 상태 */
export const useUiStore = defineStore('ui', () => {
  const loginOpen = ref(false)
  const helpOpen = ref(false)
  const chatOpen = ref(false)
  const analysisId = ref<string | null>(null)
  const toasts = ref<Toast[]>([])
  let seq = 0

  function openLogin() {
    loginOpen.value = true
  }

  function openAnalysis(id: string) {
    analysisId.value = id
  }

  function closeAnalysis() {
    analysisId.value = null
  }

  function toast(text: string, tone: Toast['tone'] = 'info') {
    const id = ++seq
    toasts.value.push({ id, text, tone })
    window.setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== id)
    }, 3200)
  }

  return {
    loginOpen,
    helpOpen,
    chatOpen,
    analysisId,
    toasts,
    openLogin,
    openAnalysis,
    closeAnalysis,
    toast,
  }
})
