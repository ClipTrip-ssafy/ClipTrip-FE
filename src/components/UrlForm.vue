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

const emit = defineEmits<{ submitted: [] }>()

const url = ref('')
const error = ref<string | null>(null)
const busy = ref(false)
const auth = useAuthStore()
const ui = useUiStore()
const library = useLibraryStore()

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
  <form class="urlform" novalidate @submit.prevent="submit">
    <div class="urlform__box" :class="{ 'has-error': error }">
      <AppIcon :src="youtubeIcon" :size="22" />
      <label for="video-url" class="sr-only">유튜브 영상 링크</label>
      <input
        id="video-url"
        v-model="url"
        class="urlform__input"
        type="url"
        inputmode="url"
        autocomplete="off"
        placeholder="유튜브 영상 링크를 붙여넣으세요"
        :aria-invalid="!!error"
        aria-describedby="video-url-hint"
      />
      <button type="submit" class="urlform__submit" :disabled="busy" aria-label="영상 분석하기">
        <span v-if="busy" class="urlform__spinner" aria-hidden="true" />
        <AppIcon v-else :src="arrowIcon" :size="20" />
      </button>
    </div>
    <p v-if="error" id="video-url-hint" class="error-text urlform__hint" role="alert">{{ error }}</p>
    <p v-else id="video-url-hint" class="urlform__hint">유튜브 영상 및 Shorts 링크를 지원해요.</p>
  </form>
</template>

<style scoped>
.urlform {
  width: min(530px, 100%);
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
