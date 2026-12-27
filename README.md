# SLASH 신입생 가이드북

서울과학기술대학교 컴퓨터공학과 신입생을 위한 Astro 정적 사이트예요. 원본 가이드북의 2025~2026년 일정 46건, 주관 행사 8편, 대학생활 8편, 꿀팁 8편, 과동아리 6편과 본문 사진 49장을 담고 있어요. [홈페이지](https://shine-musc4t.github.io/STCSE/) · [전체 가이드](https://shine-musc4t.github.io/STCSE/guide/)

## 로컬에서 보기

Node.js 22.12 이상에서 실행해요.

```sh
npm ci
ASTRO_TELEMETRY_DISABLED=1 npm run dev
```

브라우저에서 터미널에 표시된 주소를 열어요. 배포에 쓰이는 경로로 확인하려면 `PAGES_REPOSITORY=조직명/저장소명 ASTRO_TELEMETRY_DISABLED=1 npm run build`를 실행해요. 기본값은 사이트 루트예요.

## GitHub Pages 배포

1. Shine-musC4T/STCSE 저장소의 main 브랜치에 변경을 반영해요.
2. 저장소의 Settings → Pages → Build and deployment → Source를 **GitHub Actions**로 설정해요.
3. Actions → **Build and publish guidebook** → Run workflow를 실행해요. 기본 주소는 `https://조직명.github.io/저장소명/`이에요. 저장소 이름이 `조직명.github.io`라면 주소에 하위 경로가 붙지 않아요.

기본 브랜치의 변경, 수동 실행, 두 시간마다 예정된 실행으로 다시 빌드해요. GitHub 스케줄은 지연될 수 있고 공개 저장소에 60일 동안 활동이 없으면 중지될 수 있어요. 급한 수정은 **Run workflow**로 반영해요. [GitHub Actions 일정 동작](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## 노션 연동

1. 가이드북이 들어 있는 Notion 워크스페이스에서 **콘텐츠 읽기** 권한의 내부 통합을 만들어요. 원본 가이드북과 수강신청 안내에 그 통합을 연결해요. 가이드북 아래의 학사 일정, 행사, 대학생활, 꿀팁, 동아리 데이터베이스도 읽을 수 있어야 해요. [Notion 내부 통합 안내](https://developers.notion.com/guides/get-started/create-a-notion-integration)
2. GitHub Settings → Secrets and variables → Actions의 **Repository secrets**에 `NOTION_TOKEN`을 등록해요. 운영을 시작하면 **Variables**에 `NOTION_REQUIRED=true`를 설정해 토큰 누락을 배포 오류로 처리해요. 노션 계정 연결이나 이 채팅의 Notion 접근 권한은 GitHub Actions로 공유되지 않아요.
3. 원본을 다른 노션 페이지로 옮겼다면 저장소 변수에 `NOTION_HOME_ID`, `NOTION_REGISTRATION_ID`를 지정해요. 기본 읽기 대상은 아래 두 페이지예요.

   - [과기대 컴공 신입생 가이드북](https://app.notion.com/p/0eb77be7ed3e8288bed381ce16a17391)
   - [대학 생활 바로가기 → 수강신청](https://app.notion.com/p/9f877be7ed3e83c686f181355ad72559)

4. 첫 메인 3열의 콜아웃은 **인사말, 학교 링크, 학생회 링크** 순서로 두세요. 요약문은 인사말 콜아웃에 넣고, 학교·학생회 링크는 일반 텍스트에 링크를 걸거나 북마크 블록으로 추가해요. 기존 Notion 버튼만 있는 콜아웃은 초기 링크 목록으로 표시돼요. 링크된 텍스트가 하나라도 있으면 원본에 있는 텍스트 링크·북마크 목록 전체를 사용해요.
5. 수강신청 본문은 해당 노션 페이지에 제목(제목 1·2)으로 항목을 나누고 문단, 목록, 인용, 텍스트 링크를 넣어요. 수강신청 카드 일정도 바꾸려면 **신입생 수강신청 일정**이라는 제목 1·2 아래 첫 문단에 날짜, 둘째 문단에 학기·출처 설명을 적어요. 노션에 올린 본문 사진과 표, 다단, 토글, 콜아웃을 함께 갱신해요. 새 가이드북으로 복제할 때는 데이터 소스 ID를 NOTION_CALENDAR_SOURCE, NOTION_EVENTS_SOURCE, NOTION_LIFE_SOURCE, NOTION_TIPS_SOURCE, NOTION_CLUBS_SOURCE 변수에 각각 등록해요.
6. Actions에서 한 번 수동 실행해 결과를 확인해요. 노션 요청에 실패하면 배포가 중단되어 마지막 사이트가 유지돼요.

읽어온 텍스트와 링크는 공개 사이트에 게시돼요. 통합은 위 공개 항목을 담는 페이지에만 연결하고, 게시할 콘텐츠를 해당 콜아웃과 본문에 넣어요. 토큰은 빌드 전에만 사용하며 Astro 번들에 제공하지 않아요.

## 관리자 배치 편집

1. 공개 사이트 하단의 **레이아웃 관리**를 열어요.
2. 저장소 쓰기 권한이 있는 개인 GitHub 계정으로 해당 저장소에만 접근하는 [Fine-grained personal access token](https://github.com/settings/personal-access-tokens/new)을 만들어요. 권한은 **Contents: Read and write**를 선택해요.
3. 로그인 후 화살표로 위젯 순서를 조정하고 너비와 표시 여부를 바꿔요. 인사말·학교·학생회 링크, 수강신청, 달력, 갤러리 4개와 버전 이력을 각각 조정할 수 있어요. 좁은 화면에서는 위젯을 한 열로 배치해요.
4. **레이아웃 저장**을 누르면 기본 브랜치의 `src/data/layout.json`에 변경 커밋이 생겨요. 기본 브랜치가 PR만 받도록 차단돼 있으면 관리 화면에서 직접 저장할 수 없으므로, 배치 파일을 PR로 반영해야 해요. 본인 토큰은 현재 페이지 메모리에만 있고 로그아웃이나 페이지 이탈 시 사라져요.

## 자료와 관리 범위

- 저장소에는 노션에서 가져온 초기 자료를 담았어요. `src/data/archive.json`에 글과 일정을 보관하고 `public/guide/`에 본문 이미지를 보관해요. 연동 후에는 빌드할 때 노션에서 원문과 첨부를 다시 가져와요. 재배포 전까지 공개되는 이전 자료는 저장소에도 남아요.
- 기존 노션 버튼의 대상은 API가 제공하지 않아 초기 링크 목록을 사용해요. 학생회 홈페이지는 원본의 도메인 확정 대기 상태예요. 카카오톡은 [이전 공개 가이드북](https://special-playroom-334.notion.site/)의 채널을 넣었어요. 중앙동아리는 [학교 공식 안내](https://www.seoultech.ac.kr/life/student/organ/club)로 연결해요.
- 학사 일정의 달력과 전체 일정 표에는 노션 데이터베이스의 날짜를 표시해요. 중요 일정 7건의 선택, 갤러리 순서와 가이드북 버전 이력은 초기 배치를 기준으로 관리해요. 별도의 2027년 수강신청 기간은 [학교 학사일정](https://www.seoultech.ac.kr/life/sch/common/?typ=3)을 참고했어요.
- 노션을 연동하면 위 데이터베이스에 추가하는 글과 연락처, 이미지를 포함한 본문이 공개돼요. 공개할 자료만 넣어 주세요.

## 사이트 로고와 사진

서울과학기술대학교 컴퓨터공학과 제43대 학생회 SLASH의 제공 로고를 바탕으로 벡터 로고와 커서 모양 파비콘을 제작했어요. 대표 색상은 `#4159F6`이에요. 노션 원문에 있는 역대 학생회 명칭과 당시 안내 자료는 그대로 유지해요.

표지와 네 개 주제에는 [Unsplash License](https://unsplash.com/license)로 제공된 사진을 사용해요. 주제를 소개하는 사진으로, 서울과기대 캠퍼스나 실제 학과 행사를 촬영한 기록 사진으로 표기하지 않아요.

| 사용 위치 | 사진과 작가 |
| --- | --- |
| 홈 표지 | [돌로미티 초원 · Karsten Winegeart](https://unsplash.com/photos/wooden-huts-in-dolomites-meadow-kqwRj8HLTes) |
| 학생회 행사 | [공연장 · Marcel Strauß](https://unsplash.com/photos/crowd-enjoying-a-concert-with-blue-stage-lights-ubwn8GI9-2o) |
| 대학 생활 | [등굣길 · Brelyn Bashrum](https://unsplash.com/photos/students-walk-among-trees-on-a-sunny-day-PWPyzFFv5LM) |
| 꿀팁 게시판 | [창가 책상 · Todd Jiang](https://unsplash.com/photos/a-cup-of-coffee-on-a-desk-by-the-window-3rWku5vMyNw) |
| 과동아리 | [노트북으로 함께 작업하는 모습 · Compagnons](https://unsplash.com/photos/people-working-on-laptops-at-a-table-Uywp-JHgVP4) |
