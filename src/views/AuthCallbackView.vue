<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { errorMessage } from '../api/client'
import BaseButton from '../components/BaseButton.vue'
import EmptyState from '../components/EmptyState.vue'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'

/** 카카오 로그인 후 백엔드가 /auth/callback?loginCode=... 로 돌려보낸다. */
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const ui = useUiStore()
const error = ref<string | null>(null)

onMounted(async () => {
  const loginCode = route.query.loginCode
  if (typeof loginCode !== 'string' || !loginCode) {
    error.value = '로그인 정보가 없어요. 다시 로그인해 주세요.'
    return
  }
  try {
    const returnTo = await auth.finishLogin(loginCode)
    ui.toast(`${auth.displayName}, 반가워요.`)
    router.replace(returnTo)
  } catch (e) {
    error.value = errorMessage(e, '로그인을 마치지 못했어요. 다시 시도해 주세요.')
  }
})
</script>

<template>
  <div class="container page">
    <EmptyState v-if="error" title="로그인에 실패했어요" :description="error">
      <BaseButton @click="auth.startKakaoLogin('/')">다시 로그인</BaseButton>
    </EmptyState>
    <EmptyState v-else title="로그인하는 중…" description="잠시만 기다려 주세요." />
  </div>
</template>
