import axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import type { ApiErrorBody, ApiResponse, CsrfResponse, TokenResponse } from './types'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080').replace(
  /\/$/,
  '',
)

/**
 * access token 은 메모리에만 둔다. refresh token 은 백엔드가 HttpOnly 쿠키
 * (path=/api/v1/auth)로 관리한다.
 */
let accessToken: string | null = null
const tokenListeners = new Set<(token: string | null) => void>()

export function setAccessToken(token: string | null) {
  accessToken = token
  tokenListeners.forEach((fn) => fn(token))
}

export function getAccessToken() {
  return accessToken
}

export function onAccessTokenChange(fn: (token: string | null) => void) {
  tokenListeners.add(fn)
  return () => tokenListeners.delete(fn)
}

export const http = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  withCredentials: true,
  timeout: 20000,
})

http.interceptors.request.use((config) => {
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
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
  setAccessToken(data.data.accessToken)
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
        setAccessToken(data.data.accessToken)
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
