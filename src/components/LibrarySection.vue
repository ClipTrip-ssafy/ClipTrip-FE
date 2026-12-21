<script setup lang="ts">
import { computed, ref } from 'vue'
import { errorMessage } from '../api/client'
import type { VideoAnalysisSummary } from '../api/types'
import { useRouter } from 'vue-router'
import { useFeaturedStore } from '../stores/featured'
import { useLibraryStore, type LibraryFilter } from '../stores/library'
import { useUiStore } from '../stores/ui'
import BaseButton from './BaseButton.vue'
import EmptyState from './EmptyState.vue'
import SectionHeading from './SectionHeading.vue'
import SegmentedTabs from './SegmentedTabs.vue'
import VideoCard from './VideoCard.vue'

/** 영상 보관함. 홈에서는 limit 개만 보이고 「더 보기」로 보관함 화면에 간다. */
const props = defineProps<{ limit?: number; as?: 'h1' | 'h2' }>()

const library = useLibraryStore()
const ui = useUiStore()
const featured = useFeaturedStore()
const router = useRouter()

/** 고른 영상을 첫 화면 위쪽에 띄운다 */
async function feature(id: string) {
  featured.select(id)
  if (router.currentRoute.value.path !== '/') await router.push('/')
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  ui.toast('첫 화면에 이 영상을 띄웠어요.')
}
const filter = ref<LibraryFilter>('ALL')
const options: { value: LibraryFilter; label: string }[] = [
  { value: 'ALL', label: '전체' },
  { value: 'RUNNING', label: '분석 중' },
  { value: 'COMPLETED', label: '분석 완료' },
]

const list = computed(() => library.filtered(filter.value))
const visible = computed(() => (props.limit ? list.value.slice(0, props.limit) : list.value))
const retryingId = ref<string | null>(null)

async function retry(item: VideoAnalysisSummary) {
  if (retryingId.value) return
  retryingId.value = item.analysisId
  try {
    await library.retry(item)
    ui.toast('다시 분석을 시작했어요.')
  } catch (e) {
    ui.toast(errorMessage(e, '다시 분석을 요청하지 못했어요.'), 'error')
  } finally {
    retryingId.value = null
  }
}

const hasMore = computed(() => (props.limit ? list.value.length > props.limit : !!library.nextCursor))
</script>

<template>
  <section class="library" aria-labelledby="library-title">
    <div class="container">
      <SectionHeading
        id="library-title"
        :as="as"
        title="영상 보관함"
        description="분석 중인 영상과 저장된 결과를 확인하세요."
      >
        <SegmentedTabs v-model="filter" :options="options" label="분석 상태" />
      </SectionHeading>

      <p v-if="library.loading && !library.loaded" class="library__muted">불러오는 중…</p>
      <p v-else-if="library.error" class="error-text">{{ library.error }}</p>
      <div v-else-if="visible.length" class="library__grid">
        <VideoCard
          v-for="item in visible"
          :key="item.analysisId"
          :item="item"
          :retrying="retryingId === item.analysisId"
          @open="ui.openAnalysis"
          @retry="retry"
          @feature="feature"
        />
      </div>
      <EmptyState
        v-else
        class="library__empty"
        :title="filter === 'ALL' ? '아직 분석한 영상이 없어요' : '해당하는 영상이 없어요'"
        description="위 입력창에 유튜브 링크를 붙여넣어 시작해 보세요."
      />

      <div v-if="hasMore" class="library__more">
        <RouterLink v-if="limit" v-slot="{ navigate }" to="/library" custom>
          <BaseButton variant="outline" @click="navigate">더 보기</BaseButton>
        </RouterLink>
        <BaseButton v-else variant="outline" :loading="library.loading" @click="library.loadMore()">더 보기</BaseButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.library {
  padding: 72px 0 80px;
  border-block: 1px solid var(--color-border);
  background: var(--color-library-bg);
}

.library__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 15.9px;
  margin-top: 32px;
}

.library__empty {
  margin-top: 32px;
}

.library__muted {
  margin-top: 32px;
  color: var(--color-ink-soft);
}

.library__more {
  display: flex;
  justify-content: center;
  margin-top: 32px;
}

@media (max-width: 1024px) {
  .library__grid {
    gap: 12px;
  }
}

@media (max-width: 600px) {
  .library {
    padding: 48px 0 56px;
  }

  .library__grid {
    grid-template-columns: 1fr;
    margin-top: 24px;
  }
}
</style>
