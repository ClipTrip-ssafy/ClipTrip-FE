<script setup lang="ts">
import { computed, watch } from 'vue'
import BaseButton from '../components/BaseButton.vue'
import DestinationCards from '../components/DestinationCards.vue'
import HeroCarousel from '../components/HeroCarousel.vue'
import HeroVideo from '../components/HeroVideo.vue'
import LibrarySection from '../components/LibrarySection.vue'
import UrlForm from '../components/UrlForm.vue'
import { useAuthStore } from '../stores/auth'
import { DEMO_ANALYSIS } from '../data/demoAnalysis'
import { useFeaturedStore } from '../stores/featured'
import { useLibraryStore } from '../stores/library'

/** 01 비로그인 홈 / 03 로그인 홈 */
const auth = useAuthStore()
const library = useLibraryStore()
const featured = useFeaturedStore()
/** 분석을 마친 영상이 있으면 예시 사진 대신 내가 고른 영상을 띄운다 */
const showVideo = computed(() => auth.loggedIn && featured.current !== null)

/** 로그인 전 첫 화면의 예시 분석 결과 (없으면 예시 사진) */
const demo = DEMO_ANALYSIS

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
  <!-- 로그인했고 분석한 영상이 있으면: 소개 문구 없이 내 영상이 주인공 -->
  <section v-if="showVideo" class="hero hero--video" aria-labelledby="hero-title">
    <div class="container">
      <div class="hero__top">
        <h1 id="hero-title" class="hero__mine">{{ auth.me?.nickname ? `${auth.me.nickname} 님의 여행 영상` : '내 여행 영상' }}</h1>
        <UrlForm class="hero__bar" compact />
      </div>
      <HeroVideo id="hero-video" class="hero__player" wide />
    </div>
  </section>

  <!-- 처음 온 사람: 예시 영상을 직접 눌러보며 무엇을 해주는지 바로 보여준다 -->
  <section v-else-if="demo" class="hero hero--demo" aria-labelledby="hero-title">
    <div class="container">
      <div class="hero__head">
        <div>
          <h1 id="hero-title" class="hero__title hero__title--demo">영상에서 본 곳, 어디였지?</h1>
          <p class="lead hero__lead">유튜브 여행 영상 링크를 넣으면 영상 속 장소를 찾아 지도와 일정으로 정리해 드려요.</p>
        </div>
        <UrlForm class="hero__form hero__form--demo" />
      </div>
      <HeroVideo class="hero__player" wide :demo="demo" />
    </div>
  </section>

  <!-- 예시 데이터가 없을 때: 서비스 소개 -->
  <section v-else class="hero">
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

.hero--video {
  padding: 24px 0 64px;
}

.hero__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  margin-bottom: 20px;
}

.hero__mine {
  margin: 0;
  color: var(--color-deep);
  font-size: 22px;
  font-weight: 800;
  line-height: 1.3;
}

.hero__bar {
  flex: 0 1 420px;
  min-width: 0;
}

/* 로그인 전 + 예시 영상: 위에 한 줄 소개와 입력창, 아래에 예시 */
.hero--demo {
  padding: 32px 0 72px;
}

.hero__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 480px);
  align-items: end;
  gap: 16px 40px;
  margin-bottom: 28px;
}

.hero__title.hero__title--demo {
  font-size: clamp(30px, 4vw, 44px);
  line-height: 1.2;
}

.hero__form.hero__form--demo {
  margin-top: 0;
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

  .hero--video {
    padding-top: 12px;
  }

  .hero__top {
    flex-direction: column;
    align-items: stretch;
    margin-bottom: 12px;
  }

  .hero__mine {
    font-size: 18px;
  }

  .hero__bar {
    flex: none;
  }

  .hero__head {
    grid-template-columns: minmax(0, 1fr);
    margin-bottom: 18px;
  }

  .hero--demo {
    padding-top: 16px;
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
