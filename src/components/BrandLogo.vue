<script setup lang="ts">
/**
 * ClipTrip 로고.
 * 심볼: 카메라 뷰파인더(영상 속 한 장면을 '클립') 안에 장소 핀('트립').
 * 영상에서 장면을 잡아 그곳의 장소를 찾아준다는 서비스 자체를 그린 모양이다.
 * animated: 처음 열 때 한 번 뷰파인더가 초점을 맞추듯 조여 들고 핀이 내려앉는다.
 */
withDefaults(defineProps<{ size?: number; animated?: boolean; showText?: boolean }>(), {
  size: 34,
  animated: false,
  showText: true,
})
</script>

<template>
  <span class="brand" :class="{ 'is-animated': animated }">
    <svg class="brand__mark" :width="size" :height="size" viewBox="0 0 36 36" aria-hidden="true">
      <g class="brand__frame" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 12V7.5a4 4 0 0 1 4-4H12" />
        <path d="M24 3.5h4.5a4 4 0 0 1 4 4V12" />
        <path d="M32.5 24v4.5a4 4 0 0 1-4 4H24" />
        <path d="M12 32.5H7.5a4 4 0 0 1-4-4V24" />
      </g>
      <g class="brand__pin">
        <path
          d="M18 27.6s-6.6-5.9-6.6-11.3a6.6 6.6 0 0 1 13.2 0c0 5.4-6.6 11.3-6.6 11.3Z"
          fill="var(--color-primary)"
        />
        <circle cx="18" cy="16.3" r="2.5" fill="var(--color-surface)" />
      </g>
    </svg>
    <span v-if="showText" class="brand__word">ClipTrip</span>
  </span>
</template>

<style scoped>
.brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--color-deep);
}

.brand__mark {
  flex: none;
  overflow: visible;
}

.brand__word {
  font-family: 'Gabarito', var(--font-sans);
  font-size: 1.5em;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
  white-space: nowrap;
}

.brand__frame,
.brand__pin {
  transform-box: view-box;
  transform-origin: 50% 50%;
}

.is-animated .brand__frame {
  animation: brand-focus 0.6s cubic-bezier(0.2, 0.9, 0.25, 1) 0.1s both;
}

.is-animated .brand__pin {
  transform-origin: 50% 77%;
  animation: brand-land 0.45s cubic-bezier(0.3, 1.5, 0.5, 1) 0.5s both;
}

/* 마우스를 올리면 초점을 한 번 더 맞춘다 */
.brand:hover .brand__frame {
  animation: brand-refocus 0.5s ease-out;
}

@keyframes brand-focus {
  from {
    opacity: 0;
    transform: scale(1.35);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes brand-land {
  from {
    opacity: 0;
    transform: translateY(-6px) scale(0.6);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes brand-refocus {
  40% {
    transform: scale(0.88);
  }
}

@media (prefers-reduced-motion: reduce) {
  .is-animated .brand__frame,
  .is-animated .brand__pin,
  .brand:hover .brand__frame {
    animation: none;
  }
}
</style>
