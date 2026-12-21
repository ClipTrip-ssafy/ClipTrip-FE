import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { VideoAnalysisDetail, VideoAnalysisSummary } from '../api/types'
import { useAuthStore } from './auth'
import { useLibraryStore } from './library'

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 저장이 막혀도 동작은 그대로 */
  }
}

/**
 * 첫 화면에 띄울 분석 영상.
 * 고른 영상은 브라우저에 사람별로 기억하고, 고른 적이 없거나 지워졌으면 가장 최근 영상을 보여준다.
 * 새로고침 직후 보관함 목록을 받기 전에도 바로 그리도록, 마지막으로 띄운 영상과 장소도 저장해 둔다.
 * 보고 있는 동안 분석이 끝난 영상이 있으면 그 영상으로 바꾼다.
 */
export const useFeaturedStore = defineStore('featured', () => {
  const auth = useAuthStore()
  const library = useLibraryStore()
  const chosenId = ref<string | null>(null)
  const cachedVideo = ref<VideoAnalysisSummary | null>(null)

  const userId = computed(() => auth.me?.userId ?? null)
  const keys = (uid: string) => ({
    chosen: `cliptrip.featured.${uid}`,
    video: `cliptrip.featured.video.${uid}`,
    detail: `cliptrip.featured.detail.${uid}`,
  })

  watch(
    userId,
    (uid, prev) => {
      // 로그아웃하면 그 사람의 저장값을 지운다 (같은 컴퓨터를 다른 사람이 쓸 수 있다)
      if (!uid && prev) Object.values(keys(prev)).forEach((k) => localStorage.removeItem(k))
      chosenId.value = uid ? localStorage.getItem(keys(uid).chosen) : null
      cachedVideo.value = uid ? readJson<VideoAnalysisSummary>(keys(uid).video) : null
    },
    { immediate: true },
  )

  // 장소를 하나도 못 찾은 영상(노래 등)은 첫 화면에 띄울 의미가 없어서 뺀다
  const videos = computed(() => library.filtered('COMPLETED').filter((v) => v.placeCount > 0))
  const current = computed<VideoAnalysisSummary | null>(() => {
    // 목록을 받기 전에는 지난번에 띄운 영상으로 먼저 그린다
    if (!library.loaded) return cachedVideo.value
    return videos.value.find((v) => v.analysisId === chosenId.value) ?? videos.value[0] ?? null
  })

  watch(current, (v) => {
    if (!library.loaded || !userId.value) return
    cachedVideo.value = v
    writeJson(keys(userId.value).video, v)
  })

  function select(id: string) {
    chosenId.value = id
    if (userId.value) localStorage.setItem(keys(userId.value).chosen, id)
  }

  /** 마지막으로 띄운 영상의 장소 정보. 분석이 끝난 결과는 바뀌지 않아서 그대로 다시 쓴다 */
  function cachedDetail(analysisId: string) {
    if (!userId.value) return null
    const d = readJson<VideoAnalysisDetail>(keys(userId.value).detail)
    return d?.analysisId === analysisId ? d : null
  }

  function saveDetail(d: VideoAnalysisDetail) {
    if (userId.value) writeJson(keys(userId.value).detail, d)
  }

  // 분석 중이던 영상이 완료되면 그 영상을 띄운다
  const wasRunning = new Set<string>()
  watch(
    () => library.items,
    (items) => {
      for (const v of items) {
        if (library.isRunning(v.status)) wasRunning.add(v.analysisId)
        else if (wasRunning.delete(v.analysisId) && v.status === 'COMPLETED') select(v.analysisId)
      }
    },
  )

  return { videos, current, select, cachedDetail, saveDetail }
})
