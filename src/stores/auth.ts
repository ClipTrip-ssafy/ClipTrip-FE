import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  completeLogin,
  kakaoLoginUrl,
  logout as logoutRequest,
  onAccessTokenChange,
  refreshAccessToken,
} from '../api/client'
import { meApi } from '../api/endpoints'
import type { Me } from '../api/types'

export const useAuthStore = defineStore('auth', () => {
  const me = ref<Me | null>(null)
  const ready = ref(false)
  const loggedIn = computed(() => me.value !== null)
  const displayName = computed(() => (me.value?.nickname ? `${me.value.nickname} 님` : '여행자 님'))

  onAccessTokenChange((token) => {
    if (!token) me.value = null
  })

  async function loadMe() {
    try {
      me.value = await meApi.get()
    } catch {
      me.value = null
    }
  }

  /** 앱 시작 시: refresh 쿠키가 살아 있으면 로그인 상태를 되살린다. */
  async function restore() {
    if (ready.value) return
    const token = await refreshAccessToken()
    if (token) await loadMe()
    ready.value = true
  }

  function startKakaoLogin(returnTo = window.location.pathname + window.location.search) {
    sessionStorage.setItem('cliptrip.returnTo', returnTo)
    window.location.href = kakaoLoginUrl()
  }

  async function finishLogin(loginCode: string) {
    await completeLogin(loginCode)
    await loadMe()
    ready.value = true
    const returnTo = sessionStorage.getItem('cliptrip.returnTo') || '/'
    sessionStorage.removeItem('cliptrip.returnTo')
    return returnTo
  }

  async function logout() {
    await logoutRequest().catch(() => undefined)
    me.value = null
  }

  return { me, ready, loggedIn, displayName, restore, startKakaoLogin, finishLogin, logout }
})
