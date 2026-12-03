# 어디갈까 — 약속 장소 추천

시간, 위치, 1인 예산, 만남 목적을 기준으로 주변의 실제 장소를 찾아주는 한국어 웹 앱입니다. Kakao Maps JavaScript SDK와 장소 검색 서비스를 사용합니다.

## 주요 기능

- 만나는 사람들의 위치를 1~5곳 입력하고 중간 지점 주변 장소 검색
- 날짜와 시간, 1인 예산 입력
- 목적 카테고리 선택: 데이트, 맛있는 식사, 공부·작업, 친구와 모임, 산책·휴식, 문화·관광
- 목적에 맞는 Kakao 장소 검색 결과 최대 10곳 표시
- 지도 마커, 주소, 거리, Kakao 지도 바로가기 제공
- 선택한 목적에 맞지 않는 장소 유형을 제외하고, 목적 적합도를 우선해 예산·거리 등을 반영한 추천 순위 표시

거리는 직선거리 기준입니다. 예산은 장소 유형별 참고 추정치이며, 실제 가격이나 영업 여부를 보장하지 않으므로 방문 전에 확인해 주세요. 현재 날짜는 순위에 반영하지 않고 시간대만 참고합니다.

## 실행 방법

별도의 빌드 과정이나 패키지 설치가 필요 없는 정적 웹 앱입니다. 프로젝트 폴더에서 로컬 서버를 실행합니다.

```bash
python -m http.server 8000
```

브라우저에서 `http://localhost:8000`을 엽니다. Kakao API를 사용하려면 이 주소도 Kakao Developers의 JavaScript SDK 도메인에 등록해야 합니다.

## Kakao API 설정

1. Kakao Developers에서 앱을 만들고 **카카오맵/로컬 서비스**를 활성화합니다.
2. 앱의 JavaScript 키 설정에서 사용할 사이트의 origin을 SDK 도메인으로 등록합니다.
   - 로컬 테스트: `http://localhost:8000`
   - 현재 GitHub Pages 사이트: `https://01055183122l-design.github.io`
3. `index.html`의 Kakao Maps SDK 스크립트 URL에 앱의 JavaScript 키를 설정합니다.

JavaScript 키는 브라우저에서 사용되므로 페이지 소스에 노출됩니다. 비밀 키로 취급하지 말고, Kakao Developers에서 허용 도메인을 제한하세요. Admin 키나 서버 전용 자격 증명을 프런트엔드 코드에 넣지 마세요.

## 배포

현재 공개 사이트는 [GitHub Pages](https://01055183122l-design.github.io/meetup-place-recommender/)에서 제공됩니다. 저장소의 `gh-pages` 브랜치 루트가 Pages 배포 대상으로 설정되어 있습니다.

## 파일 구성

- `index.html`: 페이지 구조, 입력 폼, Kakao Maps SDK 로딩
- `app.js`: 위치·장소 검색, 추천 점수 계산, 지도와 결과 표시
- `style.css`: 반응형 레이아웃과 스타일
