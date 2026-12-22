<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { errorMessage } from '../api/client'
import { placeApi } from '../api/endpoints'
import type { PlaceDetail } from '../api/types'
import closeIcon from '../assets/icons/close.svg'
import { fetchPlaceExtras, type PlaceExtras } from '../map/placeExtras'
import { categoryLabel } from '../utils/format'
import AppIcon from './AppIcon.vue'
import BaseButton from './BaseButton.vue'

/** 지도에서 핀을 눌렀을 때 뜨는 장소 상세 카드 */
export interface DetailTarget {
  key: string
  name: string
  category: string | null
  address: string | null
  lat: number
  lng: number
  label?: string
  googlePlaceId?: string
}

const props = defineProps<{ target: DetailTarget }>()
const emit = defineEmits<{ close: []; bookmark: [target: DetailTarget]; trip: [target: DetailTarget] }>()

const detail = ref<PlaceDetail | null>(null)
const extras = ref<PlaceExtras | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const photoFailed = ref(false)

let seq = 0
async function load() {
  const id = props.target.googlePlaceId
  const mine = ++seq
  detail.value = null
  extras.value = null
  error.value = null
  photoFailed.value = false
  loading.value = false
  if (!id) return
  loading.value = true
  const [d, x] = await Promise.allSettled([placeApi.get(id), fetchPlaceExtras(id)])
  if (mine !== seq) return
  if (d.status === 'fulfilled') detail.value = d.value
  else error.value = errorMessage(d.reason, '자세한 정보를 불러오지 못했어요.')
  if (x.status === 'fulfilled') extras.value = x.value
  loading.value = false
}

watch(() => props.target.key, load, { immediate: true })

const name = computed(() => detail.value?.name || props.target.name || (loading.value ? '장소 확인 중…' : '선택한 장소'))
const resolved = computed(() => ({ ...props.target, name: name.value }))
const address = computed(() => detail.value?.address ?? props.target.address)
const category = computed(() => categoryLabel(detail.value?.category ?? props.target.category))
const mapsUrl = computed(
  () =>
    detail.value?.googleMapsUrl ??
    `https://www.google.com/maps/search/?api=1&query=${props.target.lat},${props.target.lng}` +
      (props.target.googlePlaceId ? `&query_place_id=${props.target.googlePlaceId}` : ''),
)
const saved = computed(() => (detail.value?.bookmarkIds?.length ?? 0) > 0)
const stars = computed(() => {
  const r = extras.value?.rating
  return r == null ? null : r.toFixed(1)
})
const ratingCount = computed(() => {
  const n = extras.value?.ratingCount
  return n == null ? null : n.toLocaleString('ko-KR')
})
const websiteHost = computed(() => {
  const w = extras.value?.website
  if (!w) return null
  try {
    return new URL(w).host.replace(/^www\./, '')
  } catch {
    return w
  }
})

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <article class="detail" :aria-label="`${name} 자세히 보기`" :aria-busy="loading">
    <div v-if="extras?.photoUrl && !photoFailed" class="detail__photo">
      <img :src="extras.photoUrl" alt="" @error="photoFailed = true" />
      <span v-if="extras.photoAuthor" class="detail__credit">사진 · {{ extras.photoAuthor }}</span>
    </div>

    <button type="button" class="detail__close" aria-label="닫기" @click="emit('close')">
      <AppIcon :src="closeIcon" :size="16" />
    </button>

    <div class="detail__body">
      <p class="detail__kicker">
        <span v-if="target.label" class="detail__no">{{ target.label }}</span>
        {{ category }}
        <span v-if="saved" class="detail__saved">북마크됨</span>
      </p>
      <h2 class="detail__name">{{ name }}</h2>

      <p v-if="stars" class="detail__rating">
        <span class="detail__star" aria-hidden="true">★</span>
        <strong>{{ stars }}</strong>
        <span v-if="ratingCount" class="detail__soft">리뷰 {{ ratingCount }}개</span>
      </p>

      <p v-if="extras?.summary" class="detail__summary">{{ extras.summary }}</p>

      <dl class="detail__facts">
        <template v-if="address">
          <dt>주소</dt>
          <dd>{{ address }}</dd>
        </template>
        <template v-if="extras?.todayHours || extras?.openNow != null">
          <dt>오늘</dt>
          <dd>
            <span
              v-if="extras?.openNow != null"
              class="detail__open"
              :class="extras.openNow ? 'is-open' : 'is-closed'"
            >{{ extras.openNow ? '영업 중' : '영업 종료' }}</span>
            {{ extras?.todayHours }}
          </dd>
        </template>
        <template v-if="detail?.phone">
          <dt>전화</dt>
          <dd><a :href="`tel:${detail.phone}`">{{ detail.phone }}</a></dd>
        </template>
        <template v-if="websiteHost">
          <dt>웹사이트</dt>
          <dd><a :href="extras!.website!" target="_blank" rel="noopener">{{ websiteHost }}</a></dd>
        </template>
      </dl>

      <p v-if="loading" class="detail__soft">자세한 정보를 불러오는 중…</p>
      <p v-else-if="error" class="detail__soft">{{ error }}</p>

      <div class="detail__actions">
        <slot v-if="target.googlePlaceId && (detail?.name || target.name)" name="actions" :placeName="name">
          <BaseButton size="sm" @click="emit('bookmark', resolved)">북마크 추가</BaseButton>
          <BaseButton size="sm" variant="outline" @click="emit('trip', resolved)">일정에 추가</BaseButton>
        </slot>
        <a class="detail__link" :href="mapsUrl" target="_blank" rel="noopener">구글 지도에서 보기</a>
      </div>
    </div>
  </article>
</template>

<style scoped>
.detail {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: 0 18px 40px rgba(23, 43, 39, 0.18);
  animation: rise 0.22s ease-out;
}

.detail__photo {
  position: relative;
  aspect-ratio: 16 / 8;
  background: var(--color-photo-placeholder);
}

.detail__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.detail__credit {
  position: absolute;
  right: 8px;
  bottom: 6px;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(21, 38, 33, 0.55);
  color: #fff;
  font-size: 11px;
}

.detail__close {
  position: absolute;
  top: 10px;
  right: 10px;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 1px 4px rgba(23, 43, 39, 0.2);
}

.detail__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 18px 18px;
}

.detail__kicker {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  font-weight: 700;
}

.detail__no {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #fff;
  font-size: 11px;
}

.detail__saved {
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--color-tab-active-bg);
  color: var(--color-primary);
}

.detail__name {
  padding-right: 28px;
  font-size: 20px;
  line-height: 1.3;
  font-weight: 700;
}

.detail__rating {
  display: flex;
  align-items: baseline;
  gap: 5px;
}

.detail__star {
  color: #d79a1f;
}

.detail__soft {
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
}

.detail__summary {
  color: var(--color-ink-lead);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

.detail__facts {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 12px;
  margin: 4px 0 0;
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

.detail__facts dt {
  color: var(--color-ink-soft);
}

.detail__facts dd {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}

.detail__facts a {
  color: var(--color-primary);
  font-weight: 700;
}

.detail__open {
  margin-right: 4px;
  font-weight: 700;
}

.detail__open.is-open {
  color: var(--color-primary);
}

.detail__open.is-closed {
  color: var(--color-danger);
}

.detail__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
}

.detail__link {
  margin-left: auto;
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .detail {
    animation: none;
  }
}
</style>
