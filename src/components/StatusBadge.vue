<script setup lang="ts">
import { computed } from 'vue'
import type { VideoAnalysisStatus } from '../api/types'

const props = defineProps<{ status?: VideoAnalysisStatus; label?: string; tone?: 'done' | 'run' | 'fail' | 'neutral' }>()

const view = computed(() => {
  if (props.label) return { text: props.label, tone: props.tone ?? 'done' }
  switch (props.status) {
    case 'COMPLETED':
      return { text: '분석 완료', tone: 'done' }
    case 'FAILED':
      return { text: '분석 실패', tone: 'fail' }
    default:
      return { text: '분석 중', tone: 'run' }
  }
})
</script>

<template>
  <span class="badge" :class="`badge--${view.tone}`">{{ view.text }}</span>
</template>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  height: 23px;
  padding: 0 9px;
  border-radius: 11.5px;
  font-size: var(--fs-caption);
  line-height: var(--lh-caption);
  font-weight: 700;
  white-space: nowrap;
}

.badge--done,
.badge--neutral {
  background: var(--color-tag-done-bg);
  color: var(--color-tag-done-fg);
}

.badge--run {
  background: var(--color-tag-run-bg);
  color: var(--color-tag-run-fg);
}

.badge--fail {
  background: var(--color-tag-fail-bg);
  color: var(--color-tag-fail-fg);
}
</style>
