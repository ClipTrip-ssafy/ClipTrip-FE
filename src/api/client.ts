import axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import type { ApiErrorBody, ApiResponse, CsrfResponse, TokenResponse } from './types'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080').replace(
  /\/$/,
  '',
)

/**
 * access token 은 만료 시각과 함께 localStorage 에 둔다. 새로고침해도 만료 전이면 재발급 없이 바로 쓴다.
 * refresh token 은 백엔드가 HttpOnly 쿠키(path=/api/v1/auth)로 관리한다.
 * 주의: localStorage 는 페이지의 스크립트가 읽을 수 있어서, XSS 가 생기면 토큰이 새어 나갈 수 있다.
 *       화면에 외부 텍스트를 넣을 때 v-html 을 쓰지 않는다.
 */
const TOKEN_KEY = 'cliptrip.auth'
/** 만료 직전 토큰으로 보낸 요청이 서버에서 만료되지 않게 여유를 둔다 */
const EXPIRY_MARGIN_MS = 30_000

interface StoredToken {
  token: string
  expiresAt: number
}

export type TokenChangeSource = 'this-tab' | 'other-tab'

function readStored(): StoredToken | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as StoredToken
    return typeof v.token === 'string' && typeof v.expiresAt === 'number' ? v : null
  } catch {
    return null
  }
}

let stored: StoredToken | null = readStored()
const tokenListeners = new Set<(token: string | null, source: TokenChangeSource) => void>()

function notify(source: TokenChangeSource) {
  tokenListeners.forEach((fn) => fn(stored?.token ?? null, source))
}

/** expiresIn: 초. 서버가 알려준 유효 시간 */
export function setAccessToken(token: string | null, expiresIn = 0) {
  stored = token ? { token, expiresAt: Date.now() + expiresIn * 1000 } : null
  try {
    if (stored) localStorage.setItem(TOKEN_KEY, JSON.stringify(stored))
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* 사생활 보호 모드 등으로 저장이 막혀도 이 탭에서는 계속 쓴다 */
  }
  notify('this-tab')
}

function isFresh(t: StoredToken | null): t is StoredToken {
  return !!t && t.expiresAt - EXPIRY_MARGIN_MS > Date.now()
}

/** 만료 전인 access token. 만료됐으면 null */
export function getAccessToken() {
  return isFresh(stored) ? stored.token : null
}

export function onAccessTokenChange(fn: (token: string | null, source: TokenChangeSource) => void) {
  tokenListeners.add(fn)
  return () => tokenListeners.delete(fn)
}

// 다른 탭에서 로그인·로그아웃·재발급하면 이 탭도 맞춘다
window.addEventListener('storage', (e) => {
  if (e.key !== TOKEN_KEY && e.key !== null) return
  stored = readStored()
  notify('other-tab')
})

export const http = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  withCredentials: true,
  timeout: 20000,
})

http.interceptors.request.use(async (config) => {
  if (config.headers.Authorization) return config
  let token = getAccessToken()
  // 저장된 토큰이 만료됐으면 보내기 전에 먼저 재발급한다 (인증 요청 자체는 제외: 재발급이 재발급을 기다리게 된다)
  if (!token && stored && !config.url?.startsWith('/auth/')) token = await refreshAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

/* ---------- 인증 엔드포인트 (세션 + CSRF 필요) ---------- */

async function csrfHeaders(): Promise<Record<string, string>> {
  const { data } = await http.get<ApiResponse<CsrfResponse>>('/auth/csrf')
  return { [data.data.headerName]: data.data.token }
}

export async function completeLogin(loginCode: string) {
  const headers = await csrfHeaders()
  const { data } = await http.post<ApiResponse<TokenResponse>>(
    '/auth/login/complete',
    { loginCode },
    { headers },
  )
  setAccessToken(data.data.accessToken, data.data.expiresIn)
  return data.data
}

let refreshing: Promise<string | null> | null = null

/** refresh 쿠키로 access token 을 다시 받는다. 동시에 여러 번 불려도 한 번만 요청한다. */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const headers = await csrfHeaders()
        const { data } = await http.post<ApiResponse<TokenResponse>>('/auth/refresh', null, {
          headers,
          _skipAuthRetry: true,
        } as AxiosRequestConfig)
        setAccessToken(data.data.accessToken, data.data.expiresIn)
        return data.data.accessToken
      } catch {
        setAccessToken(null)
        return null
      } finally {
        refreshing = null
      }
    })()
  }
  return refreshing
}

export async function logout() {
  try {
    const headers = await csrfHeaders()
    await http.post('/auth/logout', null, { headers })
  } finally {
    setAccessToken(null)
  }
}

export function kakaoLoginUrl() {
  return `${API_BASE_URL}/api/v1/auth/kakao`
}

/* ---------- 401 이면 한 번 재발급 후 재시도 ---------- */

http.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const config = error.config as (AxiosRequestConfig & { _retried?: boolean; _skipAuthRetry?: boolean }) | undefined
    const isAuthCall = config?.url?.startsWith('/auth/')
    if (
      error.response?.status === 401 &&
      config &&
      !config._retried &&
      !config._skipAuthRetry &&
      !isAuthCall
    ) {
      config._retried = true
      const token = await refreshAccessToken()
      if (token) {
        config.headers = { ...config.headers, Authorization: `Bearer ${token}` }
        return http.request(config)
      }
    }
    return Promise.reject(error)
  },
)

/** 화면에 보여줄 오류 문구 */
export function errorMessage(error: unknown, fallback = '잠시 후 다시 시도해 주세요.') {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as ApiErrorBody | undefined
    if (body?.error?.message) return body.error.message
    if (error.response?.status === 401) return '로그인이 필요해요.'
    if (!error.response) return '서버에 연결할 수 없어요. 네트워크를 확인해 주세요.'
  }
  return fallback
}

export function isUnauthorized(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 401
}
