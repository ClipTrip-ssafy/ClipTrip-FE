<script setup lang="ts">
import { computed } from 'vue'
import type { VideoAnalysisSummary } from '../api/types'
import fallbackImg from '../assets/img/fujiyoshida.png'
import { analysisStage, formatDate } from '../utils/format'
import BaseButton from './BaseButton.vue'
import StatusBadge from './StatusBadge.vue'

const props = defineProps<{ item: VideoAnalysisSummary; retrying?: boolean }>()
const emit = defineEmits<{ open: [id: string]; retry: [item: VideoAnalysisSummary]; feature: [id: string] }>()

const running = computed(() => props.item.status === 'PENDING' || props.item.status === 'PROCESSING')
const stage = computed(() => analysisStage(props.item.status, props.item.progress))
const title = computed(() => props.item.title || '제목을 불러오는 중인 영상')
const meta = computed(() => {
  const parts = [formatDate(props.item.createdAt)]
  if (props.item.status === 'COMPLETED') parts.push(`장소 ${props.item.placeCount}곳`)
  if (props.item.status === 'FAILED') parts.push('분석하지 못했어요')
  return parts.filter(Boolean).join(' · ')
})
const clickable = computed(() => props.item.status === 'COMPLETED')
const failed = computed(() => props.item.status === 'FAILED')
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
          <span class="card__stage">{{ stage.text }}</span>
          <span class="card__steps" :aria-label="`3단계 중 ${Math.max(stage.step, 1)}단계`">
            <span v-for="n in 3" :key="n" class="card__step" :class="{ 'is-done': n < stage.step, 'is-now': n === stage.step }" />
          </span>
          <span v-if="stage.hint" class="card__hint">{{ stage.hint }}</span>
        </div>
      </div>
      <div class="card__body">
        <StatusBadge :status="item.status" />
        <h3 class="card__title">{{ title }}</h3>
        <p class="card__meta">{{ meta }}</p>
      </div>
    </component>
    <div v-if="clickable" class="card__retry">
      <button type="button" class="card__feature" @click="emit('feature', item.analysisId)">첫 화면에서 보기</button>
    </div>
    <div v-if="failed" class="card__retry">
      <BaseButton size="sm" variant="outline" :loading="retrying" @click="emit('retry', item)">다시 분석</BaseButton>
    </div>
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

.card__stage {
  font-weight: 700;
}

.card__steps {
  display: flex;
  gap: 5px;
}

.card__step {
  width: 18px;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.35);
}

.card__step.is-done {
  background: #fff;
}

.card__step.is-now {
  background: #fff;
  animation: step-blink 1.2s ease-in-out infinite;
}

.card__hint {
  font-size: var(--fs-caption);
  opacity: 0.85;
}

@keyframes step-blink {
  50% {
    opacity: 0.4;
  }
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

.card__retry {
  padding: 0 18px 16px;
  margin-top: -4px;
}

.card__feature {
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primary);
  font-size: var(--fs-small);
  font-weight: 700;
}

.card__feature:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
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
  .card__stage {
  font-weight: 700;
}

.card__steps {
  display: flex;
  gap: 5px;
}

.card__step {
  width: 18px;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.35);
}

.card__step.is-done {
  background: #fff;
}

.card__step.is-now {
  background: #fff;
  animation: step-blink 1.2s ease-in-out infinite;
}

.card__hint {
  font-size: var(--fs-caption);
  opacity: 0.85;
}

@keyframes step-blink {
  50% {
    opacity: 0.4;
  }
}

.card__spin {
    animation: none;
  }
}
</style>
