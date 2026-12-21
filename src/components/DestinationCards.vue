<script setup lang="ts">
import fuji from '../assets/img/fujiyoshida.png'
import kyoto from '../assets/img/kyoto-higashiyama.png'
import tokyo from '../assets/img/tokyo-asakusa.png'

/** 「EXPLORE THE MAP」 오른쪽 여행지 카드. 누르면 그 지역을 지도에서 연다. */
const cards = [
  { label: '도쿄 아사쿠사', query: '아사쿠사', src: tokyo },
  { label: '교토 히가시야마', query: '히가시야마 교토', src: kyoto },
  { label: '후지요시다', query: '후지요시다', src: fuji },
]
</script>

<template>
  <ul class="dest">
    <li v-for="card in cards" :key="card.label">
      <RouterLink :to="{ path: '/map', query: { q: card.query } }" class="dest__card">
        <img :src="card.src" alt="" loading="lazy" />
        <span class="dest__label">{{ card.label }}</span>
      </RouterLink>
    </li>
  </ul>
</template>

<style scoped>
.dest {
  display: grid;
  grid-template-columns: repeat(3, 195px);
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dest__card {
  position: relative;
  display: block;
  height: 240px;
  overflow: hidden;
  border-radius: var(--radius-card-sm);
  background: var(--color-photo-placeholder);
}

.dest__card img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s;
}

.dest__card:hover img {
  transform: scale(1.04);
}

.dest__card::after {
  content: '';
  position: absolute;
  inset: 50% 0 0;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.45));
}

.dest__label {
  position: absolute;
  left: 16px;
  bottom: 14px;
  z-index: 1;
  color: #fff;
  font-size: var(--fs-body);
  line-height: var(--lh-body);
  font-weight: 700;
}

@media (max-width: 1024px) {
  .dest {
    grid-template-columns: repeat(3, 1fr);
  }

  .dest__card {
    height: 200px;
  }
}

@media (max-width: 600px) {
  .dest {
    grid-template-columns: none;
    grid-auto-flow: column;
    grid-auto-columns: 160px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    padding-bottom: 4px;
  }

  .dest li {
    scroll-snap-align: start;
  }
}
</style>
