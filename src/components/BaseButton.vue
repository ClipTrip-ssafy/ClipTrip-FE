<script setup lang="ts">
/**
 * 버튼 변형 (Figma 컴포넌트 이름 기준)
 * - primary: 지도 열기 / 로그인 / 일정 생성하기 (#28766d)
 * - outline: 더 보기 / 영상 링크 넣기 / 여행자 님 (테두리 #b4b1a6)
 * - subtle:  북마크 추가 / 취소 (#f7f6f2)
 * - light:   푸터의 영상 링크 넣기처럼 진한 배경 위 흰 버튼
 * - chat / chat-outline: 챗봇 하단 빠른 메뉴
 * - danger:  삭제
 */
withDefaults(
  defineProps<{
    variant?: 'primary' | 'outline' | 'subtle' | 'light' | 'chat' | 'chat-outline' | 'danger'
    size?: 'md' | 'sm' | 'xs'
    block?: boolean
    type?: 'button' | 'submit'
    loading?: boolean
    disabled?: boolean
  }>(),
  { variant: 'primary', size: 'md', block: false, type: 'button', loading: false, disabled: false },
)
</script>

<template>
  <button
    :type="type"
    class="btn"
    :class="[`btn--${variant}`, `btn--${size}`, { 'btn--block': block }]"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
  >
    <span v-if="loading" class="btn__spinner" aria-hidden="true" />
    <slot />
  </button>
</template>

<style scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-button);
  font-weight: 700;
  white-space: nowrap;
  transition:
    background-color 0.15s,
    border-color 0.15s,
    opacity 0.15s;
}

.btn:disabled {
  opacity: 0.55;
}

.btn--md {
  height: 43px;
  padding: 0 16px;
  font-size: var(--fs-ui);
  line-height: var(--lh-ui);
}

.btn--sm {
  height: 34px;
  padding: 0 12px;
  font-size: var(--fs-caption);
  line-height: var(--lh-caption);
}

.btn--xs {
  height: 28px;
  padding: 0 8px;
  border-radius: 7px;
  font-size: var(--fs-caption);
  line-height: var(--lh-caption);
}

.btn--block {
  width: 100%;
}

.btn--primary {
  background: var(--color-primary);
  color: #fff;
}

.btn--primary:not(:disabled):hover {
  background: var(--color-primary-hover);
}

.btn--outline {
  background: var(--color-bg);
  border-color: var(--color-border-strong);
  color: var(--color-ink);
  padding-inline: 17px;
}

.btn--outline:not(:disabled):hover {
  background: #f1f0ea;
}

.btn--subtle {
  background: var(--color-subtle);
  color: var(--color-ink);
}

.btn--subtle:not(:disabled):hover {
  background: #efede6;
}

.btn--light {
  background: var(--color-bg);
  border-color: var(--color-border-strong);
  color: var(--color-ink);
}

.btn--chat {
  background: var(--color-chat-action);
  border-color: var(--color-chat-action);
  color: var(--color-deep);
}

.btn--chat-outline {
  background: var(--color-surface);
  border-color: var(--color-chat-action-border);
  color: var(--color-deep);
}

.btn--danger {
  background: var(--color-surface);
  border-color: #e3c4bb;
  color: var(--color-danger);
}

.btn__spinner {
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
