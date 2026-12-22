<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { errorMessage } from '../api/client'
import { bookmarkApi, placeApi } from '../api/endpoints'
import type { BookmarkFolder, BookmarkPlace, PlaceSearchItem } from '../api/types'
import { categoryLabel } from '../utils/format'
import SegmentedTabs from './SegmentedTabs.vue'

/** 일정에 넣을 장소 (북마크든 검색 결과든 구글 장소 id 로 넣는다) */
export interface AddTarget {
  googlePlaceId: string
  name: string
}

/**
 * 일정 상세에서 장소를 바로 꺼내 넣는 패널. 「북마크」에서 고르거나 「검색」으로 찾는다.
 * 장소 옆 「+」를 누르면 고른 날짜의 맨 뒤에 들어간다.
 * 이미 일정에 있는 장소는 「N일차에 있음」으로 흐리게 보여 중복으로 넣지 않게 한다.
 */
const props = defineProps<{
  dayCount: number
  /** 넣을 날짜 (v-model) */
  day: number
  /** googlePlaceId → 그 장소가 들어 있는 날짜들 */
  inTrip: Map<string, number[]>
  /** 추가 중인 googlePlaceId (버튼을 잠근다) */
  adding: string | null
  /** 검색할 때 이 근처를 먼저 보여준다 (일정에 있는 장소 위치) */
  near?: { lat: number; lng: number } | null
}>()
const emit = defineEmits<{ 'update:day': [day: number]; add: [target: AddTarget] }>()

const mode = ref<'bookmarks' | 'search'>('bookmarks')
const modes = [
  { value: 'bookmarks' as const, label: '북마크' },
  { value: 'search' as const, label: '장소 검색' },
]

/* ---------- 검색 ---------- */
const searchText = ref('')
const searched = ref('')
const results = ref<PlaceSearchItem[]>([])
const searching = ref(false)
const searchError = ref<string | null>(null)

async function search() {
  const q = searchText.value.trim()
  if (!q) return
  searching.value = true
  searchError.value = null
  try {
    const near = props.near
    results.value = (
      await placeApi.search({
        query: q,
        size: 20,
        ...(near ? { lat: near.lat, lng: near.lng, radius: 30000 } : {}),
      })
    ).items
    searched.value = q
  } catch (e) {
    searchError.value = errorMessage(e, '장소를 찾지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  } finally {
    searching.value = false
  }
}

const folders = ref<BookmarkFolder[]>([])
const folderId = ref<string | null>(null)
const places = ref<BookmarkPlace[]>([])
const query = ref('')
const loadingFolders = ref(false)
const loadingPlaces = ref(false)
const error = ref<string | null>(null)

async function loadFolders() {
  loadingFolders.value = true
  error.value = null
  try {
    const list: BookmarkFolder[] = []
    let cursor: string | null = null
    do {
      const page = await bookmarkApi.listFolders(cursor)
      list.push(...page.items)
      cursor = page.nextCursor
    } while (cursor)
    folders.value = list
    // 장소가 있는 첫 폴더를 먼저 연다
    folderId.value = (list.find((f) => f.placeCount > 0) ?? list[0])?.bookmarkId ?? null
  } catch (e) {
    error.value = errorMessage(e, '북마크를 불러오지 못했어요.')
  } finally {
    loadingFolders.value = false
  }
}

let seq = 0
watch(folderId, async (id) => {
  places.value = []
  query.value = ''
  if (!id) return
  const mine = ++seq
  loadingPlaces.value = true
  error.value = null
  try {
    const list: BookmarkPlace[] = []
    let cursor: string | null = null
    do {
      const page = await bookmarkApi.listPlaces(id, cursor)
      list.push(...page.items)
      cursor = page.nextCursor
    } while (cursor)
    if (mine === seq) places.value = list
  } catch (e) {
    if (mine === seq) error.value = errorMessage(e, '폴더의 장소를 불러오지 못했어요.')
  } finally {
    if (mine === seq) loadingPlaces.value = false
  }
})

onMounted(loadFolders)

const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return places.value
  return places.value.filter((p) => `${p.name} ${p.address ?? ''}`.toLowerCase().includes(q))
})

const dayModel = computed({
  get: () => props.day,
  set: (v: number) => emit('update:day', Number(v)),
})

function inTripText(p: { googlePlaceId: string }) {
  const days = props.inTrip.get(p.googlePlaceId)
  return days?.length ? `${days.join(', ')}일차에 있음` : null
}
</script>

<template>
  <div class="bp">
    <SegmentedTabs v-model="mode" :options="modes" label="장소를 찾을 곳" variant="nav" size="sm" block />

    <div class="bp__controls">
      <label v-if="mode === 'bookmarks'" class="bp__field">
        <span class="bp__label">폴더</span>
        <select v-model="folderId" class="bp__select" :disabled="loadingFolders || !folders.length">
          <option v-for="f in folders" :key="f.bookmarkId" :value="f.bookmarkId">
            {{ f.name }} ({{ f.placeCount }})
          </option>
        </select>
      </label>
      <form v-else class="bp__field bp__searchform" role="search" @submit.prevent="search">
        <span class="bp__label">장소 이름</span>
        <span class="bp__searchrow">
          <input v-model="searchText" type="search" class="bp__select" placeholder="예: 성수 카페, 경복궁" aria-label="장소 이름으로 검색" />
          <button type="submit" class="bp__go" :disabled="searching || !searchText.trim()">찾기</button>
        </span>
      </form>
      <label class="bp__field bp__field--day">
        <span class="bp__label">넣을 날짜</span>
        <select v-model="dayModel" class="bp__select">
          <option v-for="n in dayCount" :key="n" :value="n">{{ n }}일차</option>
        </select>
      </label>
    </div>

    <template v-if="mode === 'search'">
      <p v-if="searchError" class="bp__msg error-text" role="alert">{{ searchError }}</p>
      <p v-else-if="searching" class="bp__msg">찾는 중…</p>
      <p v-else-if="!searched" class="bp__msg">
        장소 이름을 넣고 찾아보세요.<template v-if="near"> 일정에 있는 장소 근처부터 보여드려요.</template>
      </p>
      <p v-else-if="!results.length" class="bp__msg">「{{ searched }}」에 맞는 장소가 없어요. 다른 이름으로 찾아보세요.</p>
      <ul v-else class="bp__list">
        <li v-for="r in results" :key="r.googlePlaceId" class="bp__item" :class="{ 'is-in': inTripText(r) }">
          <div class="bp__body">
            <p class="bp__name">
              {{ r.name }} <span class="bp__cat">{{ categoryLabel(r.category) }}</span>
            </p>
            <p v-if="inTripText(r)" class="bp__in">{{ inTripText(r) }}</p>
            <p v-else-if="r.address" class="bp__addr">{{ r.address }}</p>
          </div>
          <button
            type="button"
            class="bp__add"
            :disabled="adding !== null"
            :aria-label="`${r.name}을(를) ${day}일차에 추가`"
            @click="emit('add', { googlePlaceId: r.googlePlaceId, name: r.name })"
          >
            <span v-if="adding === r.googlePlaceId" class="bp__spin" aria-hidden="true" />
            <svg v-else width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
            </svg>
          </button>
        </li>
      </ul>
    </template>

    <template v-else>
    <label v-if="places.length > 5" class="bp__search">
      <span class="sr-only">북마크 장소 검색</span>
      <input v-model="query" type="search" placeholder="이름이나 주소로 찾기" />
    </label>

    <p v-if="error" class="bp__msg error-text" role="alert">{{ error }}</p>
    <ul v-else-if="loadingFolders" class="bp__list" aria-busy="true" aria-label="북마크를 불러오는 중">
      <li v-for="n in 4" :key="n" class="bp__item">
        <span class="bp__body">
          <span class="skel" style="width: 60%; height: 14px" />
          <span class="skel" style="width: 80%; height: 11px; margin-top: 6px" />
        </span>
      </li>
    </ul>
    <p v-else-if="!folders.length" class="bp__msg">
      아직 북마크가 없어요. 분석 결과나 지도에서 마음에 드는 장소를 북마크해 보세요.
    </p>
    <ul v-else-if="loadingPlaces" class="bp__list" aria-busy="true" aria-label="장소를 불러오는 중">
      <li v-for="n in 4" :key="n" class="bp__item">
        <span class="bp__body">
          <span class="skel" style="width: 60%; height: 14px" />
          <span class="skel" style="width: 80%; height: 11px; margin-top: 6px" />
        </span>
      </li>
    </ul>
    <p v-else-if="!places.length" class="bp__msg">이 폴더에는 장소가 없어요.</p>
    <p v-else-if="!shown.length" class="bp__msg">「{{ query }}」에 맞는 장소가 없어요.</p>

    <ul v-else class="bp__list">
      <li v-for="p in shown" :key="p.placeId" class="bp__item" :class="{ 'is-in': inTripText(p) }">
        <div class="bp__body">
          <p class="bp__name">
            {{ p.name }} <span class="bp__cat">{{ categoryLabel(p.category) }}</span>
          </p>
          <p v-if="inTripText(p)" class="bp__in">{{ inTripText(p) }}</p>
          <p v-else-if="p.address" class="bp__addr">{{ p.address }}</p>
        </div>
        <button
          type="button"
          class="bp__add"
          :disabled="adding !== null"
          :aria-label="`${p.name}을(를) ${day}일차에 추가`"
          @click="emit('add', { googlePlaceId: p.googlePlaceId, name: p.name })"
        >
          <span v-if="adding === p.googlePlaceId" class="bp__spin" aria-hidden="true" />
          <svg v-else width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          </svg>
        </button>
      </li>
    </ul>
    </template>
  </div>
</template>

<style scoped>
.bp {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  height: 100%;
}

.bp__controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 120px;
  gap: 8px;
}

.bp__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.bp__label {
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  font-weight: 700;
}

.bp__select,
.bp__search input {
  width: 100%;
  height: 38px;
  padding: 0 10px;
  border: 1px solid var(--color-border-input);
  border-radius: 10px;
  background: var(--color-surface);
  font: inherit;
  font-size: var(--fs-small);
}

.bp__select:focus-visible,
.bp__search input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.bp__searchrow {
  display: flex;
  gap: 6px;
}

.bp__go {
  flex: none;
  height: 38px;
  padding: 0 14px;
  border: 0;
  border-radius: 10px;
  background: var(--color-primary);
  color: #fff;
  font-size: var(--fs-small);
  font-weight: 700;
}

.bp__go:disabled {
  opacity: 0.5;
}

.bp__go:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.bp__msg {
  padding: 18px 4px;
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  line-height: 1.6;
}

.bp__list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  margin: 0;
  padding: 0 4px 0 0;
  overflow-y: auto;
  list-style: none;
}

.bp__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 10px 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
}

.bp__item.is-in {
  background: var(--color-subtle);
}

.bp__item.is-in .bp__name {
  color: var(--color-ink-soft);
}

.bp__body {
  flex: 1;
  min-width: 0;
}

.bp__name {
  overflow: hidden;
  color: var(--color-ink);
  font-size: var(--fs-small);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bp__cat {
  margin-left: 4px;
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  font-weight: 600;
}

.bp__addr,
.bp__in {
  margin-top: 2px;
  overflow: hidden;
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bp__in {
  color: var(--color-primary);
  font-weight: 700;
}

.bp__add {
  flex: none;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--color-primary);
  border-radius: 10px;
  background: var(--color-surface);
  color: var(--color-primary);
}

.bp__add:hover:not(:disabled) {
  background: var(--color-primary);
  color: #fff;
}

.bp__add:disabled {
  opacity: 0.5;
}

.bp__add:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.bp__spin {
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: bp-spin 0.8s linear infinite;
}

@keyframes bp-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
