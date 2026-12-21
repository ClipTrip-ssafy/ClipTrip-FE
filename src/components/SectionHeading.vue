<script setup lang="ts">
/** 「섹션 제목」: VIDEO LIBRARY / 영상 보관함 / 설명 + 오른쪽 도구 */
defineProps<{ eyebrow?: string; title: string; description?: string; as?: 'h1' | 'h2' }>()
</script>

<template>
  <div class="heading">
    <div class="heading__text">
      <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
      <component :is="as ?? 'h2'" class="title-h2">{{ title }}</component>
      <p v-if="description" class="lead heading__desc">{{ description }}</p>
    </div>
    <div v-if="$slots.default" class="heading__tools">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px 24px;
  flex-wrap: wrap;
}

.heading__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.heading__desc {
  margin-top: 2px;
}

.heading__tools {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

@media (max-width: 600px) {
  .heading {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
