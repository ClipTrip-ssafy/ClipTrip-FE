import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { videoAnalysisApi } from '../api/endpoints'
import type { VideoAnalysisStatus, VideoAnalysisSummary } from '../api/types'
import { youtubeId } from '../utils/youtube'

export type LibraryFilter = 'ALL' | 'RUNNING' | 'COMPLETED'

const POLL_MS = 4000

/** 유튜브 링크 모양(watch, shorts, youtu.be)이 달라도 같은 영상이면 같은 키 */
function videoKey(url: string) {
  return youtubeId(url) ?? url
}

/** 영상 보관함. 분석 중인 영상이 있으면 주기적으로 다시 불러온다. */
export const useLibraryStore = defineStore('library', () => {
  const items = ref<VideoAnalysisSummary[]>([])
  const nextCursor = ref<string | null>(null)
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref<string | null>(null)
  let pollTimer: number | null = null

  const running = computed(() => items.value.filter((v) => isRunning(v.status)))

  function isRunning(status: VideoAnalysisStatus) {
    return status === 'PENDING' || status === 'PROCESSING'
  }

  /**
   * 다시 분석하면 서버에 새 분석이 생기고 예전 실패 기록도 남는다.
   * 같은 영상의 더 최근 분석이 있으면 예전 실패 기록은 보관함에서 숨긴다.
   */
  const visibleItems = computed(() => {
    const seen = new Set<string>()
    return items.value.filter((v) => {
      const key = videoKey(v.videoUrl)
      const hasNewer = seen.has(key)
      seen.add(key)
      return !(hasNewer && v.status === 'FAILED')
    })
  })

  function filtered(filter: LibraryFilter) {
    const list = visibleItems.value
    if (filter === 'RUNNING') return list.filter((v) => isRunning(v.status))
    if (filter === 'COMPLETED') return list.filter((v) => v.status === 'COMPLETED')
    return list
  }

  async function load() {
    loading.value = true
    error.value = null
    try {
      const page = await videoAnalysisApi.list({ size: 30 })
      items.value = page.items
      nextCursor.value = page.nextCursor
      loaded.value = true
      schedulePoll()
    } catch (e) {
      error.value = '영상 보관함을 불러오지 못했어요.'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function loadMore() {
    if (!nextCursor.value || loading.value) return
    loading.value = true
    try {
      const page = await videoAnalysisApi.list({ size: 30, cursor: nextCursor.value })
      items.value = [...items.value, ...page.items]
      nextCursor.value = page.nextCursor
    } finally {
      loading.value = false
    }
  }

  async function submit(url: string) {
    const created = await videoAnalysisApi.create(url)
    await load()
    return created
  }

  /** 실패한 영상을 같은 링크로 다시 분석 요청한다 */
  async function retry(item: VideoAnalysisSummary) {
    return submit(item.videoUrl)
  }

  function schedulePoll() {
    stopPolling()
    if (running.value.length === 0) return
    pollTimer = window.setTimeout(async () => {
      try {
        const page = await videoAnalysisApi.list({ size: Math.max(30, items.value.length) })
        items.value = page.items
        nextCursor.value = page.nextCursor
      } catch {
        /* 다음 주기에 다시 시도 */
      }
      schedulePoll()
    }, POLL_MS)
  }

  function stopPolling() {
    if (pollTimer) window.clearTimeout(pollTimer)
    pollTimer = null
  }

  function reset() {
    stopPolling()
    items.value = []
    nextCursor.value = null
    loaded.value = false
  }

  return { items, nextCursor, loading, loaded, error, running, filtered, load, loadMore, submit, retry, reset, isRunning }
})
