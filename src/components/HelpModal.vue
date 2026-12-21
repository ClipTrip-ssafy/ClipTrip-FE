<script setup lang="ts">
import { useUiStore } from '../stores/ui'
import BaseModal from './BaseModal.vue'

const ui = useUiStore()

const steps = [
  { title: '영상 링크 넣기', text: '유튜브 영상이나 Shorts 링크를 붙여넣으면 영상 속 장소를 찾아드려요.' },
  { title: '분석 결과 확인', text: '영상 보관함에서 분석이 끝난 영상을 누르면 장소 목록이 나와요.' },
  { title: '북마크·일정에 담기', text: '마음에 드는 장소를 북마크하거나 날짜별 일정에 추가하세요.' },
  { title: '지도에서 동선 보기', text: '지도에서 일정의 방문 순서와 이동 거리를 확인할 수 있어요.' },
  { title: '전화 예약', text: '오른쪽 아래 상담 버튼으로 해외 가게에 전화 예약을 맡길 수 있어요.' },
]
</script>

<template>
  <BaseModal :open="ui.helpOpen" title="ClipTrip 사용법" @close="ui.helpOpen = false">
    <ol class="steps">
      <li v-for="(step, i) in steps" :key="step.title" class="step">
        <span class="step__no">{{ i + 1 }}</span>
        <div>
          <p class="step__title">{{ step.title }}</p>
          <p class="step__text">{{ step.text }}</p>
        </div>
      </li>
    </ol>
  </BaseModal>
</template>

<style scoped>
.steps {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}

.step {
  display: flex;
  gap: 12px;
}

.step__no {
  flex: none;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--color-tab-active-bg);
  color: var(--color-primary);
  font-weight: 700;
  font-size: var(--fs-small);
}

.step__title {
  font-weight: 700;
  font-size: var(--fs-ui);
}

.step__text {
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  line-height: var(--lh-small);
}
</style>
