<script setup lang="ts">
import { watch } from 'vue'
import BaseButton from '../components/BaseButton.vue'
import DestinationCards from '../components/DestinationCards.vue'
import HeroCarousel from '../components/HeroCarousel.vue'
import LibrarySection from '../components/LibrarySection.vue'
import UrlForm from '../components/UrlForm.vue'
import { useAuthStore } from '../stores/auth'
import { useLibraryStore } from '../stores/library'

/** 01 비로그인 홈 / 03 로그인 홈 */
const auth = useAuthStore()
const library = useLibraryStore()

watch(
  () => auth.loggedIn,
  (loggedIn) => {
    if (loggedIn) library.load().catch(() => undefined)
    else library.reset()
  },
  { immediate: true },
)
</script>

<template>
  <section class="hero">
    <div class="hero__inner container">
      <div class="hero__copy">
        <h1 class="hero__title">영상에서 본 곳,<br />어디였지?</h1>
        <p class="lead hero__lead">
          유튜브 여행 영상 링크만 넣으면 영상 속 장소를 찾아<br class="hero__br" />
          북마크와 여행 일정으로 정리해 드려요.
        </p>
        <UrlForm class="hero__form" />
      </div>
      <HeroCarousel class="hero__photo" />
    </div>
  </section>

  <LibrarySection v-if="auth.loggedIn" :limit="3" />

  <section class="explore" :class="{ 'explore--boxed': !auth.loggedIn }" aria-labelledby="explore-title">
    <div class="explore__inner container">
      <div class="explore__copy">
        <p class="eyebrow">EXPLORE THE MAP</p>
        <h2 id="explore-title" class="title-h2">가고 싶은 곳을<br />한 지도에 모아보세요.</h2>
        <p class="lead">저장한 장소를 날짜별로 묶고, 방문 순서에 따라 동선을 확인하세요.</p>
        <RouterLink v-slot="{ navigate }" to="/map" custom>
          <BaseButton class="explore__cta" @click="navigate">지도 열기</BaseButton>
        </RouterLink>
      </div>
      <DestinationCards />
    </div>
  </section>
</template>

<style scoped>
.hero {
  padding: 40px 0 88px;
}

.hero__inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 619.4px);
  align-items: center;
  gap: 48px;
}

.hero__title {
  font-size: var(--fs-display);
  line-height: var(--lh-display);
  font-weight: 700;
  letter-spacing: -0.02em;
}

.hero__lead {
  margin-top: 20px;
}

.hero__form {
  margin-top: 36px;
}

.explore {
  padding: 88px 0;
}

.explore--boxed {
  border-top: 1px solid var(--color-border);
  background: var(--color-discover-bg);
}

.explore__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 40px;
}

.explore__copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.explore__cta {
  margin-top: 20px;
}

@media (max-width: 1024px) {
  .hero__inner {
    grid-template-columns: 1fr 1fr;
    gap: 28px;
  }

  .hero__br {
    display: none;
  }

  .explore__inner {
    flex-direction: column;
    align-items: stretch;
  }
}

@media (max-width: 600px) {
  .hero {
    padding: 16px 0 48px;
  }

  .hero__inner {
    grid-template-columns: 1fr;
  }

  .hero__photo {
    order: -1;
  }

  .hero__form {
    margin-top: 24px;
  }

  .explore {
    padding: 56px 0;
  }
}
</style>
