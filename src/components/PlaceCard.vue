<script setup lang="ts">
import { categoryLabel } from '../utils/format'

/** 분석 결과 모달·북마크·지도 검색에서 쓰는 장소 카드 (Figma 「모달 / item」) */
defineProps<{
  name: string
  category?: string | null
  address?: string | null
  description?: string | null
  /** 이미 담긴 북마크 폴더 이름들. 있으면 「북마크됨」 표시를 붙인다 */
  savedIn?: string[] | null
}>()
</script>

<template>
  <article class="place">
    <div class="place__head">
      <h3 class="place__name">{{ name }}</h3>
      <span class="place__tag">{{ categoryLabel(category) }}</span>
    </div>
    <p v-if="address" class="place__text">{{ address }}</p>
    <p v-if="description" class="place__text place__desc">{{ description }}</p>
    <p v-if="savedIn?.length" class="place__saved">
      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z" fill="currentColor" />
      </svg>
      <span>북마크됨 · {{ savedIn.join(', ') }}</span>
    </p>
    <div v-if="$slots.default" class="place__actions">
      <slot />
    </div>
  </article>
</template>

<style scoped>
.place {
  padding: 12px 11px 12px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  background: #fdfcf9;
}

.place__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.place__name {
  font-size: var(--fs-body);
  line-height: var(--lh-body);
  font-weight: 700;
}

.place__tag {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 25.2px;
  padding: 0 9px;
  border-radius: 12.6px;
  background: var(--color-tag-done-bg);
  color: var(--color-tag-done-fg);
  font-size: var(--fs-caption);
  line-height: var(--lh-caption);
  font-weight: 700;
}

.place__text {
  margin-top: 6px;
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

.place__desc {
  margin-top: 11px;
}

.place__saved {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  margin-top: 8px;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--color-tab-active-bg);
  color: var(--color-primary);
  font-size: var(--fs-caption);
  font-weight: 700;
}

.place__saved span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.place__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.place__actions :deep(.btn) {
  height: 32px;
  padding: 0 8px;
  border-radius: 8px;
  font-size: var(--fs-caption);
  line-height: var(--lh-caption);
}
</style>
