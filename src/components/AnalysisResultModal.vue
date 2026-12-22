<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { errorMessage } from '../api/client'
import { bookmarkApi, tripApi, videoAnalysisApi } from '../api/endpoints'
import type { BookmarkFolder, TripSummary, VideoAnalysisDetail, VideoAnalysisPlace } from '../api/types'
import fallbackImg from '../assets/img/fujiyoshida.png'
import { useUiStore } from '../stores/ui'
import BaseButton from './BaseButton.vue'
import BaseModal from './BaseModal.vue'
import BookmarkPickerModal from './BookmarkPickerModal.vue'
import PlaceCard from './PlaceCard.vue'
import TripFormModal, { type TripFormValue } from './TripFormModal.vue'
import TripPickerModal from './TripPickerModal.vue'

/** 05 · 분석 결과 모달 */
const ui = useUiStore()
const router = useRouter()

const detail = ref<VideoAnalysisDetail | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

/** null 이면 「장소 모두」 */
const target = ref<VideoAnalysisPlace | null>(null)
const bookmarkOpen = ref(false)
const tripPickOpen = ref(false)
const tripFormOpen = ref(false)
const busy = ref(false)
const formError = ref<string | null>(null)

const open = computed(() => ui.analysisId !== null)
const places = computed(() => detail.value?.places ?? [])
const placeRef = (p: VideoAnalysisPlace) => ({ analysisPlaceId: Number(p.analysisPlaceId) })

/**
 * 장소(placeId)별로 담긴 북마크 폴더 이름.
 * 「어떤 장소가 북마크됐는지」 알려주는 API 가 없어서, 결과 창을 열 때 폴더들을 훑어 만든다.
 */
const savedIn = ref(new Map<string, string[]>())
const savedFor = (p: VideoAnalysisPlace) => (p.placeId ? savedIn.value.get(p.placeId) ?? null : null)

async function loadSaved() {
  const map = new Map<string, string[]>()
  try {
    const folders: BookmarkFolder[] = []
    let cursor: string | null = null
    do {
      const page = await bookmarkApi.listFolders(cursor)
      folders.push(...page.items)
      cursor = page.nextCursor
    } while (cursor)
    await Promise.all(
      folders
        .filter((f) => f.placeCount > 0)
        .map(async (f) => {
          let c: string | null = null
          do {
            const page = await bookmarkApi.listPlaces(f.bookmarkId, c)
            for (const bp of page.items) map.set(bp.placeId, [...(map.get(bp.placeId) ?? []), f.name])
            c = page.nextCursor
          } while (c)
        }),
    )
  } catch {
    /* 표시를 못 해도 결과 창은 그대로 쓴다 */
  }
  savedIn.value = map
}

function markSaved(placeId: string | null, folderName: string) {
  if (!placeId) return
  const names = savedIn.value.get(placeId) ?? []
  if (names.includes(folderName)) return
  const next = new Map(savedIn.value)
  next.set(placeId, [...names, folderName])
  savedIn.value = next
}

watch(
  () => ui.analysisId,
  async (id) => {
    detail.value = null
    error.value = null
    savedIn.value = new Map()
    if (!id) return
    void loadSaved()
    loading.value = true
    try {
      detail.value = await videoAnalysisApi.get(id)
    } catch (e) {
      error.value = errorMessage(e, '분석 결과를 불러오지 못했어요.')
    } finally {
      loading.value = false
    }
  },
)

function askBookmark(place: VideoAnalysisPlace | null) {
  target.value = place
  bookmarkOpen.value = true
}

function askTrip(place: VideoAnalysisPlace) {
  target.value = place
  tripPickOpen.value = true
}

function createTripWithAll() {
  target.value = null
  formError.value = null
  tripFormOpen.value = true
}

async function onBookmarkPick(folder: BookmarkFolder) {
  busy.value = true
  const list = target.value ? [target.value] : places.value
  let ok = 0
  for (const p of list) {
    try {
      const saved = await bookmarkApi.addPlace(folder.bookmarkId, placeRef(p))
      markSaved(saved.placeId ?? p.placeId, folder.name)
      ok++
    } catch {
      /* 이미 담긴 장소 등은 건너뛴다 */
    }
  }
  busy.value = false
  bookmarkOpen.value = false
  if (ok === 0) ui.toast('이미 담겨 있거나 담을 수 없는 장소예요.', 'error')
  else ui.toast(`「${folder.name}」에 ${ok}곳을 담았어요.`)
}

async function onTripPick(trip: TripSummary, day: number) {
  if (!target.value) return
  busy.value = true
  try {
    await tripApi.addPlace(trip.tripId, { ...placeRef(target.value), day })
    tripPickOpen.value = false
    ui.toast(`「${trip.title}」 ${day}일차에 추가했어요.`)
  } catch (e) {
    ui.toast(errorMessage(e, '일정에 추가하지 못했어요.'), 'error')
  } finally {
    busy.value = false
  }
}

function openTripFormFromPicker() {
  tripPickOpen.value = false
  formError.value = null
  tripFormOpen.value = true
}

async function onTripCreate(value: TripFormValue) {
  busy.value = true
  formError.value = null
  const list = target.value ? [target.value] : places.value
  try {
    const trip = await tripApi.create({ ...value, places: list.map((p) => ({ ...placeRef(p), day: 1 })) })
    tripFormOpen.value = false
    ui.closeAnalysis()
    ui.toast('일정을 만들었어요. 날짜별로 장소를 옮겨 보세요.')
    router.push(`/trips/${trip.tripId}`)
  } catch (e) {
    formError.value = errorMessage(e, '일정을 만들지 못했어요.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <BaseModal :open="open" :title="detail?.title || '분석 결과'" :width="980" @close="ui.closeAnalysis()">
    <p v-if="loading" class="result__muted">분석 결과를 불러오는 중…</p>
    <p v-else-if="error" class="error-text" role="alert">{{ error }}</p>
    <template v-else-if="detail">
      <div class="result__intro">
        <img class="result__thumb" :src="detail.thumbnailUrl || fallbackImg" alt="" />
        <p class="result__summary">{{ detail.summary || `영상에서 장소 ${places.length}곳을 찾았어요.` }}</p>
      </div>
      <div v-if="places.length" class="result__list">
        <PlaceCard
          v-for="place in places"
          :key="place.analysisPlaceId"
          :name="place.name"
          :category="place.category"
          :address="place.address"
          :description="place.description"
          :saved-in="savedFor(place)"
        >
          <BaseButton variant="subtle" @click="askBookmark(place)">
            {{ savedFor(place) ? '다른 폴더에도 담기' : '북마크 추가' }}
          </BaseButton>
          <BaseButton variant="outline" @click="askTrip(place)">일정에 추가</BaseButton>
        </PlaceCard>
      </div>
      <p v-else class="result__muted">이 영상에서는 장소를 찾지 못했어요.</p>
    </template>

    <template v-if="detail && places.length" #footer>
      <BaseButton @click="createTripWithAll">일정 생성하기</BaseButton>
      <BaseButton variant="outline" @click="askBookmark(null)">장소 모두 북마크</BaseButton>
    </template>
  </BaseModal>

  <BookmarkPickerModal
    :open="bookmarkOpen"
    :busy="busy"
    :subtitle="target ? target.name : `장소 ${places.length}곳`"
    @close="bookmarkOpen = false"
    @pick="onBookmarkPick"
  />
  <TripPickerModal
    :open="tripPickOpen"
    :busy="busy"
    :subtitle="target?.name"
    @close="tripPickOpen = false"
    @pick="onTripPick"
    @create="openTripFormFromPicker"
  />
  <TripFormModal
    :open="tripFormOpen"
    :busy="busy"
    :error="formError"
    :initial="{ title: detail?.title ?? '' }"
    @close="tripFormOpen = false"
    @submit="onTripCreate"
  />
</template>

<style scoped>
/* 넓은 창: 썸네일 옆에 요약, 아래에 장소 카드를 두세 줄로 놓아 세로 길이를 줄인다 */
.result__intro {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  align-items: center;
  gap: 18px;
}

.result__thumb {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: var(--radius-button);
  object-fit: cover;
}

.result__summary {
  margin: 0;
  color: var(--color-ink-soft);
  font-size: var(--fs-body);
  line-height: var(--lh-body);
}

.result__list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  align-items: start;
  gap: 10px;
  margin-top: 16px;
}

@media (max-width: 600px) {
  .result__intro {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }

  .result__thumb {
    aspect-ratio: auto;
    height: 120px;
  }

  .result__list {
    grid-template-columns: minmax(0, 1fr);
  }
}

.result__muted {
  color: var(--color-ink-soft);
  font-size: var(--fs-ui);
}
</style>
