<script setup lang="ts">
import { computed } from 'vue'

/**
 * Figma에서 받은 SVG 아이콘. color 를 주면 원본 모양을 마스크로 써서 그 색으로 칠한다
 * (탭 활성 색처럼 같은 아이콘을 여러 색으로 쓸 때).
 */
const props = defineProps<{ src: string; size: number; color?: string }>()

const maskStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  backgroundColor: props.color,
  maskImage: `url("${props.src}")`,
  WebkitMaskImage: `url("${props.src}")`,
}))
</script>

<template>
  <span v-if="color" class="icon-mask" :style="maskStyle" aria-hidden="true" />
  <img v-else :src="src" :width="size" :height="size" alt="" aria-hidden="true" class="icon-img" />
</template>

<style scoped>
.icon-mask {
  display: inline-block;
  flex: none;
  mask-repeat: no-repeat;
  mask-size: 100% 100%;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-size: 100% 100%;
}

.icon-img {
  flex: none;
}
</style>
