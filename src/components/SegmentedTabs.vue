<script setup lang="ts" generic="T extends string">
/**
 * 「상태 탭」(전체 / 분석 중 / 분석 완료) 과 같은 둥근 선택 버튼 묶음.
 * variant="nav" 는 상단 내비게이션처럼 회색 배경(#f2f1ec)을 쓴다.
 * block: 칸 너비를 꽉 채우고 버튼을 똑같은 너비로 나눈다. size="sm" 은 낮은 높이.
 */
defineProps<{
  options: { value: T; label: string }[]
  label: string
  variant?: 'outline' | 'nav'
  block?: boolean
  size?: 'md' | 'sm'
}>()

const model = defineModel<T>({ required: true })
</script>

<template>
  <div
    class="tabs"
    :class="[`tabs--${variant ?? 'outline'}`, { 'tabs--block': block, 'tabs--sm': size === 'sm' }]" role="tablist" :aria-label="label">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="tab"
      class="tabs__item"
      :class="{ 'is-active': model === option.value }"
      :aria-selected="model === option.value"
      @click="model = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 46.4px;
  padding: 3px;
  border-radius: 23.2px;
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
}

.tabs--outline {
  border: 1px solid var(--color-border-filter);
}

.tabs--nav {
  background: var(--color-nav-bg);
}

.tabs__item {
  height: 38.4px;
  padding: 0 15px;
  border: 0;
  border-radius: 19.2px;
  background: transparent;
  color: var(--color-ink);
  font-size: var(--fs-ui);
  line-height: var(--lh-ui);
  font-weight: 700;
  white-space: nowrap;
}

.tabs--block {
  display: flex;
  width: 100%;
}

.tabs--block .tabs__item {
  flex: 1 1 0;
}

.tabs--sm {
  height: 38px;
  border-radius: 19px;
}

.tabs--sm .tabs__item {
  height: 32px;
  border-radius: 16px;
  font-size: var(--fs-small);
}

.tabs__item:not(.is-active):hover {
  background: rgba(40, 118, 109, 0.08);
}

.tabs__item:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.tabs__item.is-active {
  background: var(--color-primary);
  color: #fff;
}
</style>
