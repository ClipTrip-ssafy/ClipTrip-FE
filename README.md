# ClipTrip FE (여행편집)

유튜브 여행 영상 속 장소를 찾아 북마크·여행 일정·지도 동선으로 정리하는 서비스의 프론트엔드입니다.
백엔드는 [ClipTrip-BE](https://github.com/ClipTrip-ssafy/ClipTrip-BE)입니다.

## 기술 스택

Vue 3 · Vite · TypeScript · Vue Router · Pinia · axios · Leaflet(OpenStreetMap)

## 시작하기

```bash
npm install
cp .env.example .env.local   # VITE_API_BASE_URL 을 백엔드 주소로 (배포: https://cliptrip-be-production.up.railway.app)
npm run dev                  # http://localhost:5173
```

백엔드 CORS 기본 허용 주소가 `http://localhost:5173` 이라 개발 서버 포트를 5173으로 고정했습니다.

## 화면

| 경로 | 화면 |
| --- | --- |
| `/` | 홈 (비로그인 01 / 로그인 03 · 영상 링크 입력, 영상 보관함, 지도 소개) |
| `/library` | 영상 보관함 전체 |
| `/trips`, `/trips/:id` | 내 일정 · 일정 상세 (날짜별 장소, 순서 변경) |
| `/bookmarks` | 북마크 폴더와 장소 |
| `/map` | 지도 (일정 동선 / 북마크 / 장소 검색) |
| `/auth/callback` | 카카오 로그인 완료 처리 |

모달: 로그인, 사용법, 분석 결과(05), 북마크 담기, 일정에 추가. 오른쪽 아래 버튼은 전화 예약 챗봇(08~10)입니다.

## 폴더

```
src/
  api/          axios 클라이언트(토큰 재발급·CSRF), 엔드포인트, DTO 타입
  stores/       auth, ui(모달·토스트), library(영상 보관함 폴링), reservations
  components/   공통 컴포넌트, chat/ChatBot.vue
  views/        라우트 화면
  styles/       tokens.css(Figma 디자인 토큰), base.css
```
