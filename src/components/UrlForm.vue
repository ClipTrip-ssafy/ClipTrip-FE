<script setup lang="ts">
import { ref } from 'vue'
import { errorMessage, isUnauthorized } from '../api/client'
import arrowIcon from '../assets/icons/arrow-right.svg'
import youtubeIcon from '../assets/icons/youtube.svg'
import { useAuthStore } from '../stores/auth'
import { useLibraryStore } from '../stores/library'
import { useUiStore } from '../stores/ui'
import { isYoutubeUrl } from '../utils/format'
import AppIcon from './AppIcon.vue'

/** compact: 영상 위에 한 줄로 얹는 모양 (안내 문구는 화면 읽기 프로그램에만) */
const props = defineProps<{ compact?: boolean }>()
const emit = defineEmits<{ submitted: [] }>()

const url = ref('')
const error = ref<string | null>(null)
const busy = ref(false)
const auth = useAuthStore()
const ui = useUiStore()
const library = useLibraryStore()
const inputEl = ref<HTMLInputElement | null>(null)

/** 클립보드 읽기를 지원하는 브라우저에서만 「붙여넣기」 버튼을 보여준다 (https 또는 localhost 필요) */
const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText

async function pasteFromClipboard() {
  error.value = null
  let text = ''
  try {
    text = (await navigator.clipboard.readText()).trim()
  } catch {
    // 브라우저가 클립보드 읽기를 막았을 때 (권한 거부 등)
    error.value = '붙여넣기 권한이 없어요. 입력창을 누르고 Ctrl+V(휴대폰은 길게 눌러 붙여넣기)로 넣어주세요.'
    inputEl.value?.focus()
    return
  }
  if (!text) {
    error.value = '복사한 내용이 없어요. 유튜브에서 영상 링크를 먼저 복사해 주세요.'
    return
  }
  url.value = text
  inputEl.value?.focus()
  if (!isYoutubeUrl(text)) error.value = '복사한 내용이 유튜브 링크가 아니에요. 영상의 공유 링크를 복사해 주세요.'
}

async function submit() {
  error.value = null
  const value = url.value.trim()
  if (!isYoutubeUrl(value)) {
    error.value = '유튜브 영상 또는 Shorts 링크를 넣어주세요.'
    return
  }
  if (!auth.loggedIn) {
    ui.openLogin()
    return
  }
  busy.value = true
  try {
    await library.submit(value)
    url.value = ''
    ui.toast('영상 분석을 시작했어요. 영상 보관함에서 진행 상황을 볼 수 있어요.')
    emit('submitted')
  } catch (e) {
    if (isUnauthorized(e)) ui.openLogin()
    else error.value = errorMessage(e, '영상 분석을 시작하지 못했어요.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="urlform" :class="{ 'urlform--compact': props.compact }" novalidate @submit.prevent="submit">
    <div class="urlform__box" :class="{ 'has-error': error }">
      <AppIcon :src="youtubeIcon" :size="22" />
      <label for="video-url" class="sr-only">유튜브 영상 링크</label>
      <input
        id="video-url"
        ref="inputEl"
        v-model="url"
        class="urlform__input"
        type="url"
        inputmode="url"
        autocomplete="off"
        :placeholder="props.compact ? '새 영상 링크 붙여넣기' : '유튜브 영상 링크를 붙여넣으세요'"
        :aria-invalid="!!error"
        aria-describedby="video-url-hint"
      />
      <button v-if="canPaste && !url" type="button" class="urlform__paste" @click="pasteFromClipboard">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="8" y="3" width="8" height="4" rx="1" />
          <path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" />
        </svg>
        붙여넣기
      </button>
      <button type="submit" class="urlform__submit" :disabled="busy" aria-label="영상 분석하기">
        <span v-if="busy" class="urlform__spinner" aria-hidden="true" />
        <AppIcon v-else :src="arrowIcon" :size="20" />
      </button>
    </div>
    <p v-if="error" id="video-url-hint" class="error-text urlform__hint" role="alert">{{ error }}</p>
    <p v-else id="video-url-hint" class="urlform__hint" :class="{ 'sr-only': props.compact }">유튜브 영상 및 Shorts 링크를 지원해요.</p>
  </form>
</template>

<style scoped>
.urlform {
  width: min(530px, 100%);
}

.urlform--compact {
  width: 100%;
}

.urlform--compact .urlform__box {
  height: 46px;
  padding-left: 14px;
}

.urlform--compact .urlform__submit {
  width: 34px;
  height: 34px;
}

.urlform__box {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 60px;
  padding: 0 7px 0 17px;
  border: 1px solid var(--color-border-urlform);
  border-radius: var(--radius-card-sm);
  background: var(--color-surface);
}

.urlform__box:focus-within {
  border-color: var(--color-primary);
}

.urlform__box.has-error {
  border-color: var(--color-danger);
}

.urlform__input {
  flex: 1;
  min-width: 0;
  height: 42px;
  border: 0;
  outline: none;
  background: transparent;
  font-size: var(--fs-input);
  line-height: 18.8px;
}

.urlform__input::placeholder {
  color: var(--color-placeholder);
}

.urlform__paste {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  font-weight: 700;
  white-space: nowrap;
}

.urlform__paste:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.urlform__paste:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.urlform__submit {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: var(--radius-button);
  background: var(--color-primary);
}

.urlform__submit:hover {
  background: var(--color-primary-hover);
}

.urlform__spinner {
  width: 18px;
  height: 18px;
  border: 2px solid #fff;
  border-right-color: transparent;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.urlform__hint {
  margin-top: 8px;
  padding-left: 2px;
  color: var(--color-ink-hint);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
