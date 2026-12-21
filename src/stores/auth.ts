import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  completeLogin,
  kakaoLoginUrl,
  getAccessToken,
  logout as logoutRequest,
  onAccessTokenChange,
  refreshAccessToken,
} from '../api/client'
import { meApi } from '../api/endpoints'
import type { Me } from '../api/types'

/** 새로고침 직후 헤더를 바로 그리려고 내 정보(닉네임 등)도 함께 저장한다 */
const ME_KEY = 'cliptrip.me'

function readMe(): Me | null {
  try {
    const raw = localStorage.getItem(ME_KEY)
    return raw ? (JSON.parse(raw) as Me) : null
  } catch {
    return null
  }
}

function saveMe(v: Me | null) {
  try {
    if (v) localStorage.setItem(ME_KEY, JSON.stringify(v))
    else localStorage.removeItem(ME_KEY)
  } catch {
    /* 저장이 막혀도 동작은 그대로 */
  }
}

export const useAuthStore = defineStore('auth', () => {
  const me = ref<Me | null>(null)
  const ready = ref(false)
  const loggedIn = computed(() => me.value !== null)
  const displayName = computed(() => (me.value?.nickname ? `${me.value.nickname} 님` : '여행자 님'))

  onAccessTokenChange((token, source) => {
    if (!token) setMe(null)
    // 다른 탭에서 로그인했으면 이 탭도 내 정보를 불러온다
    else if (source === 'other-tab' && !me.value) loadMe()
  })

  function setMe(v: Me | null) {
    me.value = v
    saveMe(v)
  }

  async function loadMe() {
    try {
      setMe(await meApi.get())
    } catch {
      setMe(null)
    }
  }

  /**
   * 앱 시작 시 로그인 상태를 되살린다.
   * 저장된 토큰이 아직 유효하면 재발급 없이 내 정보만 불러오고,
   * 만료됐거나 없으면 refresh 쿠키로 다시 받아 본다.
   */
  async function restore() {
    if (ready.value) return
    // 유효한 토큰과 저장된 내 정보가 있으면 서버 응답을 기다리지 않고 바로 로그인 상태로 시작한다
    const cached = readMe()
    if (getAccessToken() && cached) {
      me.value = cached
      ready.value = true
      // 닉네임 변경 등은 뒤에서 맞춘다. 네트워크 오류로는 로그아웃시키지 않고,
      // 토큰이 무효라 재발급까지 실패하면 토큰이 지워지면서 로그아웃 상태가 된다
      meApi.get().then(setMe, () => undefined)
      return
    }
    const token = getAccessToken() ?? (await refreshAccessToken())
    if (token) await loadMe()
    else setMe(null)
    ready.value = true
  }

  function startKakaoLogin(returnTo = window.location.pathname + window.location.search) {
    sessionStorage.setItem('cliptrip.returnTo', returnTo)
    window.location.href = kakaoLoginUrl()
  }

  async function finishLogin(loginCode: string) {
    try {
      await completeLogin(loginCode)
      await loadMe()
    } finally {
      // 실패해도 헤더가 「확인 중」에 멈춰 있지 않게
      ready.value = true
    }
    const returnTo = sessionStorage.getItem('cliptrip.returnTo') || '/'
    sessionStorage.removeItem('cliptrip.returnTo')
    return returnTo
  }

  async function logout() {
    await logoutRequest().catch(() => undefined)
    setMe(null)
  }

  return { me, ready, loggedIn, displayName, restore, startKakaoLogin, finishLogin, logout }
})
