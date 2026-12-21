<script setup lang="ts">
import BaseButton from '../components/BaseButton.vue'
import EmptyState from '../components/EmptyState.vue'
</script>

<template>
  <div class="container page">
    <EmptyState title="페이지를 찾을 수 없어요" description="주소가 바뀌었거나 삭제된 페이지예요.">
      <RouterLink v-slot="{ navigate }" to="/" custom>
        <BaseButton @click="navigate">홈으로</BaseButton>
      </RouterLink>
    </EmptyState>
  </div>
</template>
