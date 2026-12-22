<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch,
} from "vue";
import { videoAnalysisApi } from "../api/endpoints";
import type {
  VideoAnalysisDetail,
  VideoAnalysisPlace,
  VideoAnalysisSummary,
} from "../api/types";
import { createMapCanvas, type MapCanvas, type MapPin } from "../map/mapCanvas";
import { useFeaturedStore } from "../stores/featured";
import { useLibraryStore } from "../stores/library";
import { useUiStore } from "../stores/ui";
import { categoryLabel } from "../utils/format";
import {
  formatClock,
  loadYoutubeApi,
  YT_PLAYING,
  youtubeId,
  youtubeWatchUrl,
  type YtPlayer,
} from "../utils/youtube";

/**
 * 첫 화면 오른쪽: 내가 고른 분석 영상.
 * 재생 바에 장소가 나오는 시각을 찍어 두고, 재생하면 지금 장면의 장소를 작은 지도에 표시한다.
 */
/**
 * wide: 첫 화면처럼 넓은 자리에서는 영상 옆에 장소 목록을 같이 보여준다
 * demo: 로그인 전 첫 화면에서 보여줄 예시 분석 결과. 있으면 내 영상 대신 이걸 보여준다
 */
const props = defineProps<{
  wide?: boolean;
  demo?: VideoAnalysisDetail | null;
}>();
const featured = useFeaturedStore();
const library = useLibraryStore();
const ui = useUiStore();

const video = computed<VideoAnalysisSummary | null>(() => {
  const d = props.demo;
  if (!d) return featured.current;
  return {
    analysisId: d.analysisId,
    status: d.status,
    progress: d.progress,
    videoUrl: d.videoUrl,
    title: d.title,
    thumbnailUrl: d.thumbnailUrl,
    placeCount: d.places.length,
    createdAt: d.createdAt,
    completedAt: d.completedAt,
  };
});
const detail = ref<VideoAnalysisDetail | null>(null);
const detailError = ref(false);
const cache = new Map<string, VideoAnalysisDetail>();
let seq = 0;

// 지금 띄운 영상의 장소를 저장해 두면 다음 새로고침 때 바로 그릴 수 있다
watch(detail, (d) => d && !props.demo && featured.saveDetail(d));

const videoId = computed(() => {
  const v = video.value;
  if (!v) return null;
  return detail.value?.youtubeVideoId ?? youtubeId(v.videoUrl);
});
const title = computed(
  () => detail.value?.title || video.value?.title || "분석한 영상",
);
const poster = computed(() =>
  videoId.value
    ? `https://i.ytimg.com/vi/${videoId.value}/hqdefault.jpg`
    : (video.value?.thumbnailUrl ?? ""),
);

/** 등장 순서대로 번호를 매긴 장소. 시각이 없는 장소는 뒤로 */
const places = computed(() =>
  [...(detail.value?.places ?? [])].sort(
    (a, b) =>
      (a.appearStartSec ?? Number.MAX_SAFE_INTEGER) -
      (b.appearStartSec ?? Number.MAX_SAFE_INTEGER),
  ),
);
const marks = computed(() =>
  places.value.filter((p) => p.appearStartSec != null),
);

/* ---------- 플레이어 ---------- */

const frameEl = ref<HTMLElement | null>(null);
let player: YtPlayer | null = null;
let ticker: number | null = null;
const started = ref(false);
const ready = ref(false);
const playing = ref(false);
const blocked = ref(false);
const time = ref(0);
const realDuration = ref(0);

/** 플레이어가 준비되기 전에는 마지막 장소 시각으로 길이를 짐작한다 */
const duration = computed(() => {
  if (realDuration.value > 0) return realDuration.value;
  const last = Math.max(
    0,
    ...marks.value.map((p) => p.appearEndSec ?? p.appearStartSec ?? 0),
  );
  return last > 0 ? last * 1.08 + 10 : 600;
});

/** 틀 크기가 바뀌면(화면 회전, 세로 영상으로 전환 등) 플레이어 크기도 맞춘다 */
function fitPlayer() {
  const el = frameEl.value;
  if (!player || !ready.value || !el) return;
  const r = el.getBoundingClientRect();
  if (r.width && r.height)
    player.setSize(Math.round(r.width), Math.round(r.height));
}
const resizeObs = new ResizeObserver(() => fitPlayer());
watch(frameEl, (el, prev) => {
  if (prev) resizeObs.unobserve(prev);
  if (el) resizeObs.observe(el);
});

function resetPlayer() {
  if (ticker) window.clearInterval(ticker);
  ticker = null;
  player?.destroy();
  player = null;
  frameEl.value?.replaceChildren();
  started.value = ready.value = playing.value = blocked.value = false;
  time.value = 0;
  realDuration.value = 0;
}

// 영상이 바뀌면 플레이어를 처음 상태로 돌리고 장소를 불러온다 (플레이어 변수들을 선언한 뒤에 둬야 한다)
watch(
  () => video.value?.analysisId,
  async (id) => {
    resetPlayer();
    detailError.value = false;
    if (!id) return (detail.value = null);
    // 새로고침 직후에도 장소가 바로 보이게 지난번에 받은 결과부터 쓴다
    const hit = props.demo ?? cache.get(id) ?? featured.cachedDetail(id);
    detail.value = hit ?? null;
    if (hit) return cache.set(id, hit);
    const mine = ++seq;
    try {
      const d = await videoAnalysisApi.get(id);
      cache.set(id, d);
      if (mine === seq) detail.value = d;
    } catch {
      if (mine === seq) detailError.value = true;
    }
  },
  { immediate: true },
);

async function play(sec = 0) {
  const id = videoId.value;
  if (!id) return;
  if (blocked.value) {
    window.open(youtubeWatchUrl(id, sec), "_blank", "noopener");
    return;
  }
  if (player && ready.value) {
    player.seekTo(sec, true);
    player.playVideo();
    time.value = sec;
    return;
  }
  if (started.value) return;
  started.value = true;
  time.value = sec;
  try {
    const YT = await loadYoutubeApi();
    if (videoId.value !== id || !frameEl.value) return;
    // 유튜브가 이 요소를 iframe 으로 바꾸므로 Vue 가 그리지 않는 빈 요소를 따로 넣는다
    const host = document.createElement("div");
    frameEl.value.replaceChildren(host);
    const box = frameEl.value.getBoundingClientRect();
    player = new YT.Player(host, {
      videoId: id,
      // 크기를 직접 알려줘야 플레이어 안쪽 화면도 틀 크기에 맞춰 그려진다 (안 주면 640x390 기준으로 작게 그려지기도 한다)
      width: Math.round(box.width) || "100%",
      height: Math.round(box.height) || "100%",
      host: "https://www.youtube-nocookie.com",
      playerVars: {
        autoplay: 1,
        start: Math.floor(sec),
        rel: 0,
        playsinline: 1,
        modestbranding: 1,
      },
      events: {
        onReady: () => {
          ready.value = true;
          fitPlayer();
          realDuration.value = player?.getDuration() ?? 0;
          player?.playVideo();
        },
        onStateChange: (e) => {
          playing.value = e.data === YT_PLAYING;
          if (!realDuration.value)
            realDuration.value = player?.getDuration() ?? 0;
        },
        // 101, 150: 영상 주인이 다른 사이트 재생을 막아 둠
        onError: (e) => {
          if (e.data === 101 || e.data === 150 || e.data === 100)
            blocked.value = true;
        },
      },
    });
    ticker = window.setInterval(() => {
      if (player && ready.value) time.value = player.getCurrentTime();
    }, 250);
  } catch {
    blocked.value = true;
  }
}

onBeforeUnmount(() => {
  resizeObs.disconnect();
  resetPlayer();
  canvas.value?.destroy();
});

/** 지금 장면에 나오는 장소: 가장 최근에 등장한 장소, 끝난 지 한참 지났으면 없음 */
const nowPlace = computed<VideoAnalysisPlace | null>(() => {
  if (!started.value) return null;
  let hit: VideoAnalysisPlace | null = null;
  for (const p of marks.value)
    if ((p.appearStartSec ?? 0) <= time.value + 0.5) hit = p;
  if (hit?.appearEndSec != null && time.value > hit.appearEndSec + 5)
    return null;
  return hit;
});

function pct(sec: number) {
  return `${Math.min(100, (sec / duration.value) * 100)}%`;
}

function seekTrack(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement;
  const r = el.getBoundingClientRect();
  play(((e.clientX - r.left) / r.width) * duration.value);
}

/* ---------- 작은 지도 ---------- */

const mapEl = ref<HTMLElement | null>(null);
const canvas = shallowRef<MapCanvas | null>(null);
// 휴대폰에서는 영상을 많이 가리므로 접은 채로 시작한다
const mapOpen = ref(!window.matchMedia("(max-width: 600px)").matches);

function pins(): MapPin[] {
  return places.value.flatMap((p, i) =>
    p.latitude != null && p.longitude != null
      ? [
          {
            key: p.analysisPlaceId,
            lat: p.latitude,
            lng: p.longitude,
            label: String(i + 1),
            title: p.name,
            active: nowPlace.value?.analysisPlaceId === p.analysisPlaceId,
            dim:
              nowPlace.value !== null &&
              nowPlace.value.analysisPlaceId !== p.analysisPlaceId,
          },
        ]
      : [],
  );
}

function draw(fit: boolean) {
  const list = pins();
  canvas.value?.render(list, [], fit && list.length > 0);
}

function onPin(key: string) {
  const p = places.value.find((x) => x.analysisPlaceId === key);
  if (p?.appearStartSec != null) play(p.appearStartSec);
}

/** 장소를 받는 중: 아직 결과가 없고 실패도 아닐 때 */
const placesLoading = computed(
  () => !!video.value && !detail.value && !detailError.value,
);
/** 뼈대 줄 수: 목록에서 이미 아는 장소 수만큼 (최소 3, 최대 7) */
const skeletonCount = computed(() =>
  Math.min(7, Math.max(3, video.value?.placeCount ?? 0)),
);
const hasPins = computed(() => places.value.some((p) => p.latitude != null));
let creating = false;

// 좌표 있는 장소가 생겨 지도가 보일 때 처음 만든다 (숨겨진 상태로 만들면 크기를 못 잰다)
watch(
  [mapEl, hasPins],
  async ([el, has]) => {
    if (!el || !has || canvas.value || creating) return;
    creating = true;
    const c = await createMapCanvas(el, onPin, { compact: true });
    creating = false;
    if (!mapEl.value) return c.destroy();
    canvas.value = c;
    draw(true);
  },
  { flush: "post" },
);
watch(places, async () => {
  await nextTick();
  canvas.value?.resize();
  draw(true);
});
watch(nowPlace, () => draw(false));

async function toggleMap() {
  mapOpen.value = !mapOpen.value;
  if (!mapOpen.value) return;
  await nextTick();
  canvas.value?.resize();
  draw(true);
}
const strip = computed(() => (props.demo ? [] : featured.videos.slice(0, 12)));
/** 장소 목록이나 재생 바 번호에 마우스를 올린 장소: 양쪽의 같은 번호를 함께 키운다 */
const linkedId = ref<string | null>(null);
/** 분석 중인 영상: 목록 맨 위에 「영상 보는 중」으로 보여주고, 끝나면 일반 영상으로 바뀐다 */
const analyzing = computed(() => (props.demo ? [] : library.running));
</script>

<template>
  <div
    v-if="video"
    class="hv"
    :class="{ 'hv--wide': props.wide }"
  >
    <div class="hv__player">
      <div class="hv__stage">
        <div ref="frameEl" class="hv__frame" />

        <button
          v-if="!started || blocked"
          type="button"
          class="hv__poster"
          :aria-label="blocked ? `${title} 유튜브에서 보기` : `${title} 재생`"
          @click="play(0)"
        >
          <img v-if="poster" :src="poster" alt="" />
          <span class="hv__play" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24">
              <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
            </svg>
          </span>
          <span class="hv__caption">
            <template v-if="blocked"
              >이 영상은 여기서 재생할 수 없어요 · 유튜브에서 보기</template
            >
            <template v-else>{{ title }}</template>
          </span>
        </button>

        <span v-if="props.demo" class="hv__badge">예시 영상</span>

        <div v-show="hasPins" class="hv__map">
          <div
            v-show="mapOpen"
            ref="mapEl"
            class="hv__mapcanvas"
            role="region"
            aria-label="영상 속 장소 지도"
          />
          <button
            type="button"
            class="hv__maptoggle"
            :aria-expanded="mapOpen"
            @click="toggleMap"
          >
            {{ mapOpen ? "지도 숨기기" : "지도" }}
          </button>
        </div>
      </div>

      <div class="hv__timeline">
        <div class="hv__track" @click="seekTrack">
          <span
            class="hv__progress"
            :style="{ width: started ? pct(time) : '0%' }"
          />
        </div>
        <button
          v-for="p in marks"
          :key="p.analysisPlaceId"
          type="button"
          class="hv__mark"
          :class="{
            'is-now': nowPlace?.analysisPlaceId === p.analysisPlaceId,
            'is-linked': linkedId === p.analysisPlaceId,
          }"
          :style="{ left: pct(p.appearStartSec ?? 0) }"
          @mouseenter="linkedId = p.analysisPlaceId"
          @mouseleave="linkedId = null"
          @focus="linkedId = p.analysisPlaceId"
          @blur="linkedId = null"
          :aria-label="`${formatClock(p.appearStartSec ?? 0)} ${p.name} 장면으로 이동`"
          @click="play(p.appearStartSec ?? 0)"
        >
          <span class="hv__dot">{{ places.indexOf(p) + 1 }}</span>
          <span class="hv__tip" aria-hidden="true"
            >{{ formatClock(p.appearStartSec ?? 0) }} {{ p.name }}</span
          >
        </button>
      </div>

      <div class="hv__now">
        <p class="hv__nowtext" aria-live="polite">
          <template v-if="nowPlace">
            <span class="hv__clock">{{
              formatClock(nowPlace.appearStartSec ?? 0)
            }}</span>
            <strong>{{ nowPlace.name }}</strong>
          </template>
          <template v-else-if="detailError"
            >장소 정보를 불러오지 못했어요.</template
          >
          <template v-else-if="!detail">장소를 불러오는 중…</template>
        </p>
        <button
          v-if="!props.demo"
          type="button"
          class="hv__more"
          @click="ui.openAnalysis(video.analysisId)"
        >
          결과 자세히 보기
        </button>
      </div>
    </div>

    <div class="hv__side">
      <!-- 다른 영상으로 바꾸면 장소를 받는 동안 같은 자리에 뼈대를 보여준다 (목록이 사라졌다 나타나지 않게) -->
      <section
        v-if="props.wide && placesLoading"
        class="hv__places"
        aria-labelledby="hv-places-title"
        aria-busy="true"
      >
        <h2 id="hv-places-title" class="hv__places-title">영상 속 장소</h2>
        <p class="sr-only" role="status">장소를 불러오는 중이에요</p>
        <ol class="hv__list" aria-hidden="true">
          <li v-for="n in skeletonCount" :key="n" class="hv__item hv__item--skeleton">
            <span class="hv__itemno hv__bone"></span>
            <span class="hv__itembody">
              <span class="hv__bone hv__bone--name"></span>
              <span class="hv__bone hv__bone--meta"></span>
            </span>
            <span class="hv__bone hv__bone--time"></span>
          </li>
        </ol>
      </section>
      <section
        v-else-if="props.wide && places.length"
        class="hv__places"
        aria-labelledby="hv-places-title"
      >
        <h2 id="hv-places-title" class="hv__places-title">
          영상 속 장소 <span>{{ places.length }}곳</span>
        </h2>
        <ol class="hv__list">
          <li v-for="(p, i) in places" :key="p.analysisPlaceId">
            <button
              type="button"
              class="hv__item"
              :class="{
                'is-now': nowPlace?.analysisPlaceId === p.analysisPlaceId,
                'is-linked': linkedId === p.analysisPlaceId,
              }"
              @mouseenter="linkedId = p.analysisPlaceId"
              @mouseleave="linkedId = null"
              @focus="linkedId = p.analysisPlaceId"
              @blur="linkedId = null"
              :aria-current="
                nowPlace?.analysisPlaceId === p.analysisPlaceId
                  ? 'true'
                  : undefined
              "
              :disabled="p.appearStartSec == null"
              @click="play(p.appearStartSec ?? 0)"
            >
              <span class="hv__itemno">{{ i + 1 }}</span>
              <span class="hv__itembody">
                <span class="hv__itemname">{{ p.name }}</span>
                <span class="hv__itemmeta">
                  {{ categoryLabel(p.category)
                  }}<template v-if="p.address"> · {{ p.address }}</template>
                </span>
              </span>
              <span class="hv__itemtime">{{
                p.appearStartSec != null
                  ? formatClock(p.appearStartSec)
                  : "시각 없음"
              }}</span>
            </button>
          </li>
        </ol>
      </section>

      <section
        v-if="strip.length + analyzing.length > 1"
        class="hv__videos"
        aria-labelledby="hv-videos-title"
      >
        <h2 v-if="props.wide" id="hv-videos-title" class="hv__places-title">
          내 분석 영상 <span>{{ strip.length + analyzing.length }}개</span>
        </h2>
        <ul
          class="hv__strip"
          :aria-label="props.wide ? undefined : '첫 화면에 띄울 영상 고르기'"
        >
          <li v-for="v in analyzing" :key="v.analysisId">
            <div class="hv__thumb hv__thumb--running" :title="v.title ?? ''">
              <span class="hv__thumbmedia">
                <img
                  :src="v.thumbnailUrl || `https://i.ytimg.com/vi/${youtubeId(v.videoUrl)}/mqdefault.jpg`"
                  alt=""
                  loading="lazy"
                />
                <span class="hv__thumbspin" aria-hidden="true" />
              </span>
              <span class="hv__thumbtext">
                <span class="hv__thumbtitle">{{ v.title || "새 영상" }}</span>
                <span class="hv__thumbstate" role="status">영상 보는 중이에요</span>
              </span>
            </div>
          </li>
          <li v-for="v in strip" :key="v.analysisId">
            <button
              type="button"
              class="hv__thumb"
              :aria-pressed="v.analysisId === video.analysisId"
              :title="v.title ?? ''"
              @click="featured.select(v.analysisId)"
            >
              <img
                :src="
                  v.thumbnailUrl ||
                  `https://i.ytimg.com/vi/${youtubeId(v.videoUrl)}/mqdefault.jpg`
                "
                alt=""
                loading="lazy"
              />
              <span class="hv__thumbtitle">{{
                v.title || "제목 없는 영상"
              }}</span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
.hv {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.hv__stage {
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: var(--radius-hero);
  background: #10201d;
}

.hv__frame,
.hv__frame :deep(iframe) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}

.hv__poster {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  width: 100%;
  padding: 0;
  border: 0;
  background: #10201d;
  color: #fff;
  cursor: pointer;
}

.hv__poster img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.85;
  transition: opacity 0.2s;
}

.hv__poster::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 50%, rgba(16, 32, 29, 0.75));
}

.hv__poster:hover img {
  opacity: 1;
}

.hv__play {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  padding-left: 3px;
  border-radius: 50%;
  background: var(--color-primary);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
  transition: transform 0.15s;
}

.hv__poster:hover .hv__play {
  transform: scale(1.06);
}

.hv__badge {
  position: absolute;
  z-index: 2;
  top: 14px;
  left: 14px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(16, 32, 29, 0.78);
  color: #fff;
  font-size: var(--fs-caption);
  font-weight: 700;
  pointer-events: none;
}

.hv__caption {
  position: absolute;
  z-index: 1;
  left: 22px;
  right: 22px;
  bottom: 18px;
  overflow: hidden;
  text-align: left;
  font-size: var(--fs-small);
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 영상 오른쪽 위의 작은 지도 */
.hv__map {
  position: absolute;
  z-index: 2;
  top: 12px;
  right: 12px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.hv__mapcanvas {
  position: relative;
  z-index: 0;
  isolation: isolate;
  width: 168px;
  height: 120px;
  overflow: hidden;
  border: 2px solid #fff;
  border-radius: 12px;
  background: #e7ece4;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
}

.hv__maptoggle {
  padding: 3px 9px;
  border: 0;
  border-radius: 999px;
  background: rgba(16, 32, 29, 0.72);
  color: #fff;
  font-size: var(--fs-caption);
  font-weight: 700;
}

/* 재생 바 */
.hv__timeline {
  position: relative;
  height: 30px;
  margin: 0 12px;
}

.hv__track {
  position: absolute;
  top: 13px;
  left: 0;
  right: 0;
  height: 4px;
  border-radius: 2px;
  background: var(--color-border);
  cursor: pointer;
}

.hv__track::before {
  content: "";
  position: absolute;
  inset: -10px 0;
}

.hv__progress {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 2px;
  background: var(--color-primary);
}

.hv__mark {
  position: absolute;
  top: 3px;
  padding: 0;
  border: 0;
  background: none;
  transform: translateX(-50%);
}

.hv__dot {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: var(--color-deep);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
  transition:
    transform 0.15s,
    background 0.15s;
}

.hv__mark:hover .hv__dot,
.hv__mark:focus-visible .hv__dot {
  transform: scale(1.15);
}

.hv__mark.is-now .hv__dot {
  background: var(--color-primary);
  transform: scale(1.25);
}

/* 오른쪽 목록에서 이 장소에 마우스를 올렸을 때: 재생 바의 같은 번호도 커지고 이름이 뜬다 */
.hv__mark.is-linked .hv__dot {
  background: var(--color-primary);
  transform: scale(1.3);
}

.hv__tip {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--color-deep);
  color: #fff;
  font-size: var(--fs-caption);
  font-weight: 700;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transform: translateX(-50%);
  transition: opacity 0.12s;
}

.hv__mark:hover .hv__tip,
.hv__mark:focus-visible .hv__tip,
.hv__mark.is-linked .hv__tip {
  opacity: 1;
}

/* 지금 장면 */
.hv__now {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 28px;
}

.hv__nowtext {
  min-width: 0;
  overflow: hidden;
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.hv__nowtext strong {
  color: var(--color-ink);
  font-size: 15px;
}

.hv__clock {
  margin-right: 8px;
  color: var(--color-primary);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.hv__more {
  flex: none;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primary);
  font-size: var(--fs-small);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* 영상 고르기 */
.hv__strip {
  display: flex;
  gap: 10px;
  margin: 0;
  padding: 2px 2px 6px;
  overflow-x: auto;
  list-style: none;
  scroll-snap-type: x proximity;
}

.hv__thumb {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 112px;
  padding: 0;
  border: 0;
  background: none;
  text-align: left;
  scroll-snap-align: start;
  opacity: 0.7;
  transition: opacity 0.15s;
}

.hv__thumb:hover,
.hv__thumb[aria-pressed="true"] {
  opacity: 1;
}

.hv__thumb img {
  width: 112px;
  height: 63px;
  border: 2px solid transparent;
  border-radius: 8px;
  object-fit: cover;
}

.hv__thumb[aria-pressed="true"] img {
  border-color: var(--color-primary);
}

.hv__thumb--running {
  opacity: 1;
  cursor: default;
}

.hv__thumbmedia {
  position: relative;
  flex: none;
  display: block;
}

.hv__thumbmedia img {
  display: block;
  filter: brightness(0.55);
}

.hv__thumbspin {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 18px;
  height: 18px;
  margin: -9px 0 0 -9px;
  border: 2px solid #fff;
  border-right-color: transparent;
  border-radius: 50%;
  animation: hv-thumbspin 0.9s linear infinite;
}

@keyframes hv-thumbspin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hv__thumbspin {
    animation: none;
  }
}

.hv__thumbtext {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.hv__thumbstate {
  color: var(--color-primary);
  font-size: var(--fs-caption);
  font-weight: 700;
}

.hv--wide .hv__thumb--running:hover {
  background: none;
}

.hv__thumbtitle {
  overflow: hidden;
  color: var(--color-ink);
  font-size: var(--fs-caption);
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 쇼츠: 세로 화면. 화면 높이를 넘지 않게 */
/* 넓은 자리: 왼쪽 영상, 오른쪽 장소 목록, 아래 영상 고르기 */
.hv__player {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.hv--wide {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(260px, 340px);
  gap: 16px 28px;
  align-items: start;
}

/* 오른쪽 칸: 위에 영상 속 장소, 아래에 내 분석 영상. 높이는 왼쪽 영상 칸에 맞춘다 */
.hv__side {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}

.hv--wide .hv__side {
  align-self: stretch;
  height: 0;
  min-height: 100%;
}

.hv__places {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 120px;
}

.hv__videos {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  min-height: 0;
  max-height: 46%;
}

/* 넓은 자리의 영상 목록은 세로로: 왼쪽 썸네일, 오른쪽 제목 */
.hv--wide .hv__strip {
  flex-direction: column;
  gap: 6px;
  padding: 0 4px 0 0;
  overflow-x: hidden;
  overflow-y: auto;
  scroll-snap-type: none;
}

.hv--wide .hv__thumb {
  flex-direction: row;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 6px;
  border-radius: 10px;
  opacity: 1;
}

.hv--wide .hv__thumb:hover {
  background: var(--color-surface);
}

.hv--wide .hv__thumb[aria-pressed="true"] {
  background: var(--color-tab-active-bg);
}

.hv--wide .hv__thumb img {
  flex: none;
  width: 88px;
  height: 50px;
}

.hv--wide .hv__thumbtitle {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  white-space: normal;
  font-size: var(--fs-small);
  line-height: 1.35;
}

.hv__places-title {
  margin-bottom: 10px;
  font-size: 17px;
  font-weight: 800;
}

.hv__places-title span {
  color: var(--color-ink-soft);
  font-size: var(--fs-small);
  font-weight: 600;
}

.hv__list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0 4px 0 0;
  overflow-y: auto;
  list-style: none;
}

.hv__item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
  text-align: left;
  transition:
    border-color 0.15s,
    background 0.15s;
}

.hv__item:not(:disabled):hover {
  border-color: var(--color-primary);
}

.hv__item:disabled {
  cursor: default;
}

.hv__item.is-now {
  border-color: var(--color-primary);
  background: var(--color-tab-active-bg);
}

.hv__item--skeleton {
  cursor: default;
}

/* 뼈대: 은은하게 빛이 지나가는 회색 막대 */
.hv__item--skeleton .hv__bone {
  display: block;
  border-radius: 6px;
  background: linear-gradient(
      90deg,
      transparent 0%,
      rgba(255, 255, 255, 0.7) 50%,
      transparent 100%
    )
    0 0 / 200% 100% no-repeat,
    var(--color-border);
  animation: hv-shimmer 1.3s ease-in-out infinite;
}

.hv__itemno.hv__bone {
  border-radius: 50%;
}

.hv__bone--name {
  width: 55%;
  height: 13px;
  margin: 2px 0 7px;
}

.hv__bone--meta {
  width: 80%;
  height: 10px;
}

.hv__bone--time {
  flex: none;
  width: 30px;
  height: 12px;
}

.hv__list li:nth-child(2n) .hv__bone--name {
  width: 42%;
}

.hv__list li:nth-child(3n) .hv__bone--meta {
  width: 66%;
}

@keyframes hv-shimmer {
  from {
    background-position: 150% 0, 0 0;
  }
  to {
    background-position: -50% 0, 0 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hv__item--skeleton .hv__bone {
    animation: none;
  }
}

.hv__itemno {
  flex: none;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--color-deep);
  color: #fff;
  font-size: 12px;
  font-weight: 800;
  transition:
    transform 0.15s ease,
    background-color 0.15s ease;
}

.hv__item.is-now .hv__itemno {
  background: var(--color-primary);
}

/* 목록 줄이나 재생 바의 같은 번호에 마우스를 올리면 번호가 커진다 */
.hv__item.is-linked .hv__itemno {
  background: var(--color-primary);
  transform: scale(1.15);
}

@media (prefers-reduced-motion: reduce) {
  .hv__itemno,
  .hv__dot {
    transition: none;
  }
}

.hv__itembody {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.hv__itemname {
  overflow: hidden;
  color: var(--color-ink);
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.hv__itemmeta {
  overflow: hidden;
  color: var(--color-ink-soft);
  font-size: var(--fs-caption);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.hv__itemtime {
  flex: none;
  color: var(--color-primary);
  font-size: var(--fs-small);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.hv__item:disabled .hv__itemtime {
  color: var(--color-ink-soft);
  font-weight: 400;
}

@media (max-width: 900px) {
  .hv--wide {
    grid-template-columns: minmax(0, 1fr);
  }

  .hv--wide .hv__side {
    height: auto;
    min-height: 0;
  }

  .hv__places {
    max-height: 320px;
  }

  /* 좁은 화면에서는 영상 목록을 다시 가로로 넘겨 보게 */
  .hv--wide .hv__videos {
    max-height: none;
  }

  .hv--wide .hv__strip {
    flex-direction: row;
    overflow-x: auto;
    overflow-y: hidden;
  }

  .hv--wide .hv__thumb {
    flex-direction: column;
    align-items: stretch;
    width: 112px;
    padding: 0;
  }

  .hv--wide .hv__thumb img {
    width: 112px;
    height: 63px;
  }

  .hv--wide .hv__thumbtitle {
    display: block;
    white-space: nowrap;
    font-size: var(--fs-caption);
  }
}

@media (max-width: 600px) {
  /* 휴대폰: 좌우 여백까지 써서 화면 끝까지 넓힌다 */
  .hv__stage {
    margin-inline: calc(var(--gutter) * -1);
    border-radius: 0;
  }

  .hv__poster .hv__caption {
    left: 16px;
    right: 16px;
  }

  .hv__mapcanvas {
    width: 120px;
    height: 86px;
  }

  .hv__map {
    top: 8px;
    right: 8px;
  }

  .hv__now {
    flex-wrap: wrap;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hv__dot,
  .hv__play,
  .hv__poster img {
    transition: none;
  }
}
</style>
