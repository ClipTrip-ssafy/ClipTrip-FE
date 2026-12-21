/** 유튜브 링크 모양(watch, shorts, youtu.be, embed)에서 11자리 영상 ID 를 꺼낸다 */
export function youtubeId(url: string): string | null {
  const m = url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)
  return m ? m[1]! : null
}

/** 초를 3:05, 1:02:09 처럼 바꾼다 */
export function formatClock(sec: number) {
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

export function youtubeWatchUrl(id: string, sec = 0) {
  return `https://www.youtube.com/watch?v=${id}${sec > 0 ? `&t=${Math.floor(sec)}s` : ''}`
}

/* ---------- YouTube IFrame Player API (필요한 부분만) ---------- */

export interface YtPlayer {
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  getDuration(): number
  getPlayerState(): number
  loadVideoById(opts: { videoId: string; startSeconds?: number }): void
  setSize(width: number, height: number): void
  destroy(): void
}

interface YtNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string
      width?: number | string
      height?: number | string
      host?: string
      playerVars?: Record<string, string | number>
      events?: {
        onReady?: () => void
        onStateChange?: (e: { data: number }) => void
        onError?: (e: { data: number }) => void
      }
    },
  ) => YtPlayer
}

declare global {
  interface Window {
    YT?: YtNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

export const YT_PLAYING = 1

let loading: Promise<YtNamespace> | null = null

/** 유튜브 플레이어 스크립트는 처음 재생할 때 한 번만 불러온다 */
export function loadYoutubeApi(): Promise<YtNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => {
        prev?.()
        resolve(window.YT!)
      }
      const s = document.createElement('script')
      s.src = 'https://www.youtube.com/iframe_api'
      s.async = true
      s.onerror = () => {
        loading = null
        reject(new Error('유튜브 플레이어를 불러오지 못했어요.'))
      }
      document.head.appendChild(s)
    })
  }
  return loading
}
