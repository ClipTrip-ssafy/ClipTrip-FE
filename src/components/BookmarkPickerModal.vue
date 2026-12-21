<script setup lang="ts">
import { ref, watch } from 'vue'
import { errorMessage } from '../api/client'
import { bookmarkApi } from '../api/endpoints'
import type { BookmarkFolder } from '../api/types'
import BaseButton from './BaseButton.vue'
import BaseModal from './BaseModal.vue'

/** 장소를 담을 북마크 폴더를 고른다. 폴더가 없으면 바로 만든다. */
const props = defineProps<{ open: boolean; subtitle?: string; busy?: boolean }>()
const emit = defineEmits<{ close: []; pick: [folder: BookmarkFolder] }>()

const folders = ref<BookmarkFolder[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const newName = ref('')
const creating = ref(false)

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    loading.value = true
    error.value = null
    try {
      folders.value = (await bookmarkApi.listFolders()).items
    } catch (e) {
      error.value = errorMessage(e, '북마크 폴더를 불러오지 못했어요.')
    } finally {
      loading.value = false
    }
  },
)

async function create() {
  const name = newName.value.trim()
  if (!name) return
  creating.value = true
  error.value = null
  try {
    const folder = await bookmarkApi.createFolder(name)
    newName.value = ''
    emit('pick', folder)
  } catch (e) {
    error.value = errorMessage(e, '폴더를 만들지 못했어요.')
  } finally {
    creating.value = false
  }
}
</script>

<template>
  <BaseModal :open="open" title="북마크에 담기" :width="460" @close="emit('close')">
    <p v-if="subtitle" class="lead picker__sub">{{ subtitle }}</p>
    <p v-if="loading" class="picker__muted">폴더를 불러오는 중…</p>
    <ul v-else-if="folders.length" class="picker__list">
      <li v-for="folder in folders" :key="folder.bookmarkId">
        <button type="button" class="picker__item" :disabled="busy" @click="emit('pick', folder)">
          <span class="picker__name">{{ folder.name }}</span>
          <span class="picker__muted">장소 {{ folder.placeCount }}곳</span>
        </button>
      </li>
    </ul>
    <p v-else class="picker__muted">아직 북마크 폴더가 없어요. 새 폴더를 만들어 주세요.</p>

    <form class="picker__new" @submit.prevent="create">
      <label class="field-label" for="new-folder">새 폴더</label>
      <div class="picker__row">
        <input id="new-folder" v-model="newName" class="input" maxlength="50" placeholder="예: 도쿄 맛집" />
        <BaseButton type="submit" :loading="creating" :disabled="!newName.trim() || busy">만들고 담기</BaseButton>
      </div>
    </form>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
  </BaseModal>
</template>

<style scoped>
.picker__sub {
  margin-bottom: 12px;
}

.picker__list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.picker__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  background: #fdfcf9;
  text-align: left;
}

.picker__item:hover {
  border-color: var(--color-primary);
}

.picker__name {
  font-weight: 700;
  font-size: var(--fs-ui);
}

.picker__muted {
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}

.picker__new {
  margin-top: 18px;
}

.picker__row {
  display: flex;
  gap: 8px;
}
</style>
