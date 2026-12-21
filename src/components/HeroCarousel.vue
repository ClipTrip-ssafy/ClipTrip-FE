<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import fuji from '../assets/img/hero-fuji.png'
import kyoto from '../assets/img/kyoto-higashiyama.png'

/** 히어로 오른쪽 사진. 5초마다 넘어가고 「Ⅱ」로 멈출 수 있다. */
const slides = [
  { src: fuji, country: 'JAPAN', city: 'FUJIYOSHIDA', alt: '후지산과 츄레이토 탑' },
  { src: kyoto, country: 'JAPAN', city: 'KYOTO HIGASHIYAMA', alt: '교토 히가시야마의 오층탑 골목' },
]

const index = ref(0)
const playing = ref(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
let timer: number | null = null

onMounted(() => {
  timer = window.setInterval(() => {
    if (playing.value) index.value = (index.value + 1) % slides.length
  }, 5000)
})

onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer)
})
</script>

<template>
  <figure class="hero-photo" aria-roledescription="carousel">
    <TransitionGroup name="fade">
      <img
        v-for="(slide, i) in slides"
        v-show="i === index"
        :key="slide.src"
        :src="slide.src"
        :alt="slide.alt"
        class="hero-photo__img"
      />
    </TransitionGroup>
    <figcaption class="hero-photo__label">
      {{ slides[index]!.country }} <span class="hero-photo__slash">/</span> {{ slides[index]!.city }}
    </figcaption>
    <button
      type="button"
      class="hero-photo__pause"
      :aria-label="playing ? '사진 넘김 멈추기' : '사진 넘김 다시 시작'"
      :aria-pressed="!playing"
      @click="playing = !playing"
    >
      {{ playing ? 'Ⅱ' : '▶' }}
    </button>
  </figure>
</template>

<style scoped>
.hero-photo {
  position: relative;
  margin: 0;
  aspect-ratio: 619.4 / 458.8;
  overflow: hidden;
  border-radius: var(--radius-hero);
  background: var(--color-hero-placeholder);
}

.hero-photo__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hero-photo__label {
  position: absolute;
  left: 24px;
  bottom: 24px;
  color: #fff;
  font-size: var(--fs-caption);
  line-height: var(--lh-caption);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
}

.hero-photo__slash {
  color: var(--color-deep-tint);
}

.hero-photo__pause {
  position: absolute;
  right: 18px;
  bottom: 18px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: var(--color-playback);
  color: #fff;
  font-size: var(--fs-caption);
  font-weight: 700;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.6s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
