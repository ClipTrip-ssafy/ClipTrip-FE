<script setup lang="ts">
import { computed } from 'vue'
import type { VideoAnalysisSummary } from '../api/types'
import fallbackImg from '../assets/img/fujiyoshida.png'
import { formatDate } from '../utils/format'
import StatusBadge from './StatusBadge.vue'

const props = defineProps<{ item: VideoAnalysisSummary }>()
const emit = defineEmits<{ open: [id: string] }>()

const running = computed(() => props.item.status === 'PENDING' || props.item.status === 'PROCESSING')
const title = computed(() => props.item.title || '제목을 불러오는 중인 영상')
const meta = computed(() => {
  const parts = [formatDate(props.item.createdAt)]
  if (props.item.status === 'COMPLETED') parts.push(`장소 ${props.item.placeCount}곳`)
  if (props.item.status === 'FAILED') parts.push('다시 시도해 주세요')
  return parts.filter(Boolean).join(' · ')
})
const clickable = computed(() => props.item.status === 'COMPLETED')
</script>

<template>
  <article class="card" :class="{ 'is-clickable': clickable }">
    <component
      :is="clickable ? 'button' : 'div'"
      :type="clickable ? 'button' : undefined"
      class="card__hit"
      :aria-label="clickable ? `${title} 분석 결과 보기` : undefined"
      @click="clickable && emit('open', item.analysisId)"
    >
      <div class="card__media">
        <img :src="item.thumbnailUrl || fallbackImg" alt="" loading="lazy" />
        <div v-if="running" class="card__processing" role="status">
          <span class="card__spin" aria-hidden="true" />
          <span>영상 분석 중{{ item.progress ? ` · ${item.progress}%` : '' }}</span>
        </div>
      </div>
      <div class="card__body">
        <StatusBadge :status="item.status" />
        <h3 class="card__title">{{ title }}</h3>
        <p class="card__meta">{{ meta }}</p>
      </div>
    </component>
  </article>
</template>

<style scoped>
.card {
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  transition:
    box-shadow 0.15s,
    transform 0.15s;
}

.card.is-clickable:hover {
  box-shadow: 0 10px 28px rgba(23, 43, 39, 0.1);
  transform: translateY(-2px);
}

.card__hit {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
}

.card__media {
  position: relative;
  aspect-ratio: 400.7 / 212;
  background: var(--color-photo-placeholder);
}

.card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.card__processing {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: var(--color-processing);
  color: #fff;
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

.card__spin {
  width: 27px;
  height: 27px;
  border: 3px solid #fff;
  border-right-color: rgba(255, 255, 255, 0.35);
  border-radius: 50%;
  animation: spin 1.1s linear infinite;
}

.card__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 17px 18px 16px;
}

.card__title {
  margin-top: 2px;
  font-size: var(--fs-card-title);
  line-height: var(--lh-card-title);
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.card__meta {
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .card__spin {
    animation: none;
  }
}
</style>
