<script setup lang="ts">
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import BaseButton from './BaseButton.vue'
import BaseModal from './BaseModal.vue'

const ui = useUiStore()
const auth = useAuthStore()
</script>

<template>
  <BaseModal :open="ui.loginOpen" title="로그인" @close="ui.loginOpen = false">
    <p class="login__text">
      카카오 계정으로 로그인하면 영상 분석 결과와 북마크, 여행 일정을 저장할 수 있어요.
    </p>
    <BaseButton block class="login__button" @click="auth.startKakaoLogin()">카카오로 로그인</BaseButton>
  </BaseModal>
</template>

<style scoped>
.login__text {
  margin-top: 4px;
  font-size: var(--fs-body);
  line-height: var(--lh-body);
}

.login__button {
  margin-top: 24px;
}
</style>
