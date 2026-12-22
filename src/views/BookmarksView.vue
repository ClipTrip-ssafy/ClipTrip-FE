<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ActionDialog, { type DialogAction } from '../components/ActionDialog.vue'
import { errorMessage } from '../api/client'
import { bookmarkApi, tripApi } from '../api/endpoints'
import type { BookmarkFolder, BookmarkPlace, TripSummary } from '../api/types'
import BaseButton from '../components/BaseButton.vue'
import EmptyState from '../components/EmptyState.vue'
import LoginRequired from '../components/LoginRequired.vue'
import PlaceCard from '../components/PlaceCard.vue'
import SectionHeading from '../components/SectionHeading.vue'
import TripPickerModal from '../components/TripPickerModal.vue'
import { useWhenLoggedIn } from '../composables/useRequireLogin'
import { useUiStore } from '../stores/ui'

/** 북마크 (디자인에 없는 화면 — 분석 결과 모달의 장소 카드 스타일을 따른다) */
const ui = useUiStore()
const action = ref<DialogAction | null>(null)

const folders = ref<BookmarkFolder[]>([])
const selectedId = ref<string | null>(null)
const places = ref<BookmarkPlace[]>([])
const loading = ref(false)
const placesLoading = ref(false)
const error = ref<string | null>(null)
const newName = ref('')
const tripTarget = ref<BookmarkPlace | null>(null)
const busy = ref(false)

const selected = computed(() => folders.value.find((f) => f.bookmarkId === selectedId.value) ?? null)

async function loadFolders() {
  loading.value = true
  error.value = null
  try {
    folders.value = (await bookmarkApi.listFolders()).items
    if (!selected.value) await select(folders.value[0]?.bookmarkId ?? null)
  } catch (e) {
    error.value = errorMessage(e, '북마크를 불러오지 못했어요.')
  } finally {
    loading.value = false
  }
}

const auth = useWhenLoggedIn(loadFolders)
watch(() => auth.me?.userId, () => { action.value = null })


async function select(id: string | null) {
  selectedId.value = id
  places.value = []
  if (!id) return
  placesLoading.value = true
  try {
    places.value = (await bookmarkApi.listPlaces(id)).items
  } catch (e) {
    ui.toast(errorMessage(e, '장소를 불러오지 못했어요.'), 'error')
  } finally {
    placesLoading.value = false
  }
}

async function createFolder() {
  const name = newName.value.trim()
  if (!name) return
  try {
    const folder = await bookmarkApi.createFolder(name)
    newName.value = ''
    folders.value = [folder, ...folders.value]
    await select(folder.bookmarkId)
  } catch (e) {
    ui.toast(errorMessage(e, '폴더를 만들지 못했어요.'), 'error')
  }
}

function renameFolder() {
  const folder = selected.value
  if (!folder) return
  action.value = {
    title: '폴더 이름 바꾸기',
    message: '폴더 이름',
    button: '저장',
    initialName: folder.name,
    async run(name) {
      const updated = await bookmarkApi.renameFolder(folder.bookmarkId, name)
      folders.value = folders.value.map(f => f.bookmarkId === updated.bookmarkId ? updated : f)
      ui.toast('폴더 이름을 변경했어요.')
    },
  }
}

function deleteFolder() {
  const folder = selected.value
  if (!folder) return
  action.value = {
    title: '폴더를 삭제할까요?',
    message: `「${folder.name}」 폴더와 폴더에 저장한 북마크가 함께 삭제돼요.`,
    button: '폴더 삭제',
    async run() {
      await bookmarkApi.deleteFolder(folder.bookmarkId)
      folders.value = folders.value.filter(f => f.bookmarkId !== folder.bookmarkId)
      await select(folders.value[0]?.bookmarkId ?? null)
      ui.toast('폴더를 삭제했어요.')
    },
  }
}

async function removePlace(place: BookmarkPlace) {
  if (!selected.value) return
  try {
    await bookmarkApi.removePlace(selected.value.bookmarkId, place.placeId)
    places.value = places.value.filter((p) => p.placeId !== place.placeId)
    folders.value = folders.value.map((f) =>
      f.bookmarkId === selectedId.value ? { ...f, placeCount: Math.max(0, f.placeCount - 1) } : f,
    )
  } catch (e) {
    ui.toast(errorMessage(e, '장소를 빼지 못했어요.'), 'error')
  }
}

async function addToTrip(trip: TripSummary, day: number) {
  if (!tripTarget.value) return
  busy.value = true
  try {
    await tripApi.addPlace(trip.tripId, { googlePlaceId: tripTarget.value.googlePlaceId, day })
    ui.toast(`「${trip.title}」 ${day}일차에 추가했어요.`)
    tripTarget.value = null
  } catch (e) {
    ui.toast(errorMessage(e, '일정에 추가하지 못했어요.'), 'error')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="page container">
    <ActionDialog v-if="action && auth.loggedIn" :action="action" @close="action = null" />
    <SectionHeading as="h1" title="북마크" />

    <div class="bm__body">
      <LoginRequired v-if="!auth.loggedIn" description="로그인하면 장소를 폴더별로 모을 수 있어요." />
      <div v-else-if="loading && !folders.length" class="bm" aria-busy="true" aria-label="북마크를 불러오는 중">
        <aside class="bm__folders">
          <span class="skel" style="height: 40px" />
          <div class="bm__skelfolders">
            <span v-for="n in 4" :key="n" class="skel" style="height: 40px; border-radius: 10px" />
          </div>
        </aside>
        <div class="bm__places">
          <span class="skel" style="width: 160px; height: 24px" />
          <div class="bm__grid bm__skelgrid">
              <div v-for="n in 4" :key="n" class="bm__skelcard">
                <span class="skel" style="width: 60%; height: 15px" />
                <span class="skel" style="width: 85%; height: 12px" />
                <span class="skel" style="width: 50%; height: 30px; margin-top: 6px; border-radius: 10px" />
              </div>
          </div>
        </div>
      </div>
      <p v-else-if="error" class="error-text">{{ error }}</p>
      <div v-else class="bm">
        <aside class="bm__folders">
          <form class="bm__new" @submit.prevent="createFolder">
            <label class="sr-only" for="bm-new">새 폴더 이름</label>
            <input id="bm-new" v-model="newName" class="input" maxlength="50" placeholder="새 폴더 이름" />
            <BaseButton type="submit" :disabled="!newName.trim()">추가</BaseButton>
          </form>
          <ul class="bm__list">
            <li v-for="f in folders" :key="f.bookmarkId">
              <button
                type="button"
                class="folder"
                :class="{ 'is-active': f.bookmarkId === selectedId }"
                :aria-current="f.bookmarkId === selectedId || undefined"
                @click="select(f.bookmarkId)"
              >
                <span class="folder__name">{{ f.name }}</span>
                <span class="folder__count">{{ f.placeCount }}</span>
              </button>
            </li>
          </ul>
          <p v-if="!folders.length" class="muted">폴더를 만들어 장소를 모아보세요.</p>
        </aside>

        <div class="bm__places">
          <template v-if="selected">
            <div class="bm__head">
              <h2 class="bm__title">{{ selected.name }}</h2>
              <div class="bm__tools">
                <RouterLink v-slot="{ navigate }" :to="{ path: '/map', query: { bookmark: selected.bookmarkId } }" custom>
                  <BaseButton size="sm" @click="navigate">지도에서 보기</BaseButton>
                </RouterLink>
                <BaseButton size="sm" variant="outline" @click="renameFolder">이름 바꾸기</BaseButton>
                <BaseButton size="sm" variant="danger" @click="deleteFolder">삭제</BaseButton>
              </div>
            </div>
            <div v-if="placesLoading" class="bm__grid" aria-busy="true" aria-label="장소를 불러오는 중">
              <div v-for="n in 4" :key="n" class="bm__skelcard">
                <span class="skel" style="width: 60%; height: 15px" />
                <span class="skel" style="width: 85%; height: 12px" />
                <span class="skel" style="width: 50%; height: 30px; margin-top: 6px; border-radius: 10px" />
              </div>
            </div>
            <div v-else-if="places.length" class="bm__grid">
              <PlaceCard v-for="p in places" :key="p.placeId" :name="p.name" :category="p.category" :address="p.address">
                <BaseButton variant="outline" @click="tripTarget = p">일정에 추가</BaseButton>
                <BaseButton variant="subtle" @click="removePlace(p)">빼기</BaseButton>
              </PlaceCard>
            </div>
            <EmptyState
              v-else
              title="담긴 장소가 없어요"
              description="영상 분석 결과나 지도 검색에서 「북마크 추가」를 눌러보세요."
            />
          </template>
          <EmptyState v-else title="폴더를 골라주세요" />
        </div>
      </div>
    </div>

    <TripPickerModal
      :open="tripTarget !== null"
      :busy="busy"
      :subtitle="tripTarget?.name"
      @close="tripTarget = null"
      @pick="addToTrip"
      @create="$router.push('/trips')"
    />
  </section>
</template>

<style scoped>
.bm__body {
  margin-top: 32px;
}

.muted {
  color: var(--color-ink-soft);
}

.bm {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.bm__folders {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.bm__new {
  display: flex;
  gap: 6px;
}

.bm__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.folder {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--radius-button);
  background: transparent;
  text-align: left;
  font-weight: 700;
}

.folder:hover {
  background: var(--color-subtle);
}

.folder.is-active {
  background: var(--color-primary);
  color: #fff;
}

.folder__count {
  font-size: var(--fs-caption);
  opacity: 0.8;
}

.bm__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}

.bm__title {
  font-size: var(--fs-modal-title);
  line-height: var(--lh-modal-title);
  font-weight: 700;
}

.bm__tools {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.bm__skelfolders {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 14px;
}

.bm__skelgrid {
  margin-top: 18px;
}

.bm__skelcard {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  background: #fdfcf9;
}

.bm__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 1024px) {
  .bm {
    grid-template-columns: 220px minmax(0, 1fr);
  }

  .bm__grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .bm {
    grid-template-columns: 1fr;
  }

  .bm__list {
    flex-direction: row;
    overflow-x: auto;
  }

  .folder {
    width: auto;
    gap: 8px;
    white-space: nowrap;
  }
}
</style>
