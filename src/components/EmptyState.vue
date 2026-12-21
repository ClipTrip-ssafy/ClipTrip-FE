<script setup lang="ts">
defineProps<{ title: string; description?: string }>()
</script>

<template>
  <div class="empty">
    <p class="empty__title">{{ title }}</p>
    <p v-if="description" class="empty__desc">{{ description }}</p>
    <div v-if="$slots.default" class="empty__actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 48px 20px;
  border: 1px dashed var(--color-border-filter);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  text-align: center;
}

.empty__title {
  font-size: var(--fs-card-title);
  line-height: var(--lh-card-title);
  font-weight: 700;
}

.empty__desc {
  color: var(--color-ink-soft);
  font-size: var(--fs-ui);
  line-height: var(--lh-ui);
}

.empty__actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
</style>
