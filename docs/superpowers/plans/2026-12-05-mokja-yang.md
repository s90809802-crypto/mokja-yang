# 목자 양 데스크톱 캐릭터 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 금식수련회 D-day를 세며 바탕화면을 걷는 3D 피규어풍 '목자 양' Electron 앱 (맥·윈도우).

**Architecture:** 캐릭터 크기(320×360)의 작은 투명 창이 스스로 화면 하단을 따라 움직인다(클래식 데스크톱 펫 방식). 렌더러는 three.js로 양을 실시간 렌더하고, 날짜·행동·멘트 결정은 순수 함수 모듈(`schedule.js`)이 맡아 node:test로 검증한다. 멘트·날짜는 `content.json`.

**Tech Stack:** Electron 33+, electron-builder, three (r170+, node_modules에서 importmap으로 로드), node:test, GitHub Actions.

**Spec:** `docs/2026-12-05-mokja-yang-design.md`

## Global Constraints

- 수련회: "2026 대전충남 CCC 금식수련회", 2026-12-28~2026-12-31, 배재대학교.
- 시험 주간: 2026-12-05 ~ 2026-12-11 (포함).
- 말풍선: 평균 15~20분 간격(랜덤), 6초 표시, 같은 멘트 하루 1회.
- 렌더 30fps 상한, 숨김/가려짐 시 렌더 정지.
- 외부 네트워크 사용 없음, 데이터 수집 없음, 서명 없음.
- 기존 캐릭터(우사기 등)를 닮지 않은 오리지널 양.
- 대상 OS: macOS arm64·x64(.dmg), Windows x64(.exe NSIS).

## Review Focus

1. 투명 영역 클릭 통과 — 캐릭터 밖을 클릭하면 뒤 창이 눌려야 함 (Task 4 hit-test).
2. 다중 모니터/작업표시줄 위치(윈도우 작업표시줄이 위·옆) — 주 모니터 `workArea` 하단 기준으로 걸어야 함 (Task 4 `clampToWorkArea` 테스트).
3. 자정·날짜 경계 — 12/11 23:59는 시험, 12/12 00:00은 카운트다운; 12/28 당일 D-day (Task 2 테스트).
4. 앱을 며칠 켜 둔 채 날짜가 바뀌어도 모드 전환 (Task 5: 매 행동 선택 시 `new Date()` 재평가).
5. 숨기기 상태에서 CPU 사용 — 렌더 루프 정지 (Task 5).

---

### Task 1: 프로젝트 뼈대 + content.json

**Files:** Create `package.json`, `content.json`, `.gitignore`
- [ ] scripts: `start` (electron .), `test` (node --test test/), `dist` (electron-builder)
- [ ] build 설정: appId `kr.ccc.mokjayang`, productName `목자 양`, mac dmg arm64+x64, win nsis x64, `files` 에 `src/**`, `content.json`, `node_modules/three/build/three.module.js`
- [ ] content.json 키: `event {name,start,end,place}`, `examWeek {start,end}`, `lines {exam[], encourage[], countdown[], ipad[], phone[], retreat[], after[], sleep[]}` (`{d}` 자리표시자 = 남은 일수)
- [ ] npm install, git init, commit

### Task 2: schedule.js (순수 로직, TDD)

**Files:** Create `src/shared/schedule.js`, `test/schedule.test.js`
**Produces:**
- `getPhase(date: Date, content) -> 'exam'|'countdown'|'retreat'|'after'`
- `daysUntil(date: Date, isoDay: string) -> number` (로컬 자정 기준 정수)
- `pickAction(phase, hour: number, rng: ()=>number) -> 'walk'|'encourage'|'ipad'|'study'|'phone'|'sleep'` — hour 0~5 → 'sleep'; exam 가중치 study .5, encourage .3, phone .1, ipad .1 (walk는 행동 사이 이동으로 별도); 그 외 encourage .35, ipad .3, phone .35; study는 exam에만
- `pickLine(phase, action, content, used: Set<string>, date, rng) -> string` — 후보: action별 목록 + (countdown이면 절반 확률로 countdown 목록), 사용한 것 제외, 전부 썼으면 used 무시; `{d}` 치환
- `nextBubbleDelayMs(rng) -> number` in [15*60e3, 20*60e3]
- [ ] 테스트: 12/11 23:59 exam, 12/12 00:00 countdown, 12/28 retreat, 12/31 23:59 retreat, 2027-01-01 after; daysUntil(12/5,'2026-12-28')=23; hour 2 → sleep; exam 아닌 phase에서 study 안 나옴(rng 0..1 sweep); pickLine 중복 회피; delay 범위
- [ ] 실패 확인 → 구현 → 통과 → commit

### Task 3: 3D 양 모델 + 미리보기 렌더

**Files:** Create `src/renderer/sheep.js`, `src/renderer/preview.html`, `scripts/render-preview.mjs`
**Produces:** `createSheep(THREE) -> { root: Group, parts: {head, body, armL, armR, legL, legR, eyes, props:{ipad, phone, desk, headband}} , setFacing(dir: 1|-1), setPose(action, t: seconds) }`
- 머티리얼: 피부/털 MeshPhysicalMaterial clearcoat .6, 정장 roughness .85 남색 #26335C, 넥타이 #8E2F3B, 금십자 metalness .7 #E2B44F, 털 #FFFFFF 계열 구 클러스터
- 포즈: walk(다리 교차·몸 bob), encourage(한 팔 흔들기), ipad(앉아 고개 숙임), study(책상+머리띠+필기), phone(폰 귀에), sleep(눈 감고 고개 끄덕), idle 숨쉬기 공통
- [ ] playwright로 각 포즈 PNG 렌더 → 사용자에게 보여 주고 피드백
- [ ] commit

### Task 4: Electron 메인 프로세스

**Files:** Create `src/main/main.js`, `src/main/geometry.js`, `src/preload.js`, `test/geometry.test.js`
**Produces (preload `window.pet`):** `moveTo(x,y)`, `getWorkArea() -> {x,y,width,height}`, `setClickThrough(bool)`, `onToggle(cb)`, `onBubbles(cb)`, `getSettings()`
- `clampToWorkArea(x, y, w, h, workArea) -> {x,y}` (geometry.js, 테스트: 왼쪽/오른쪽/위 작업표시줄 케이스)
- 창: transparent, frame false, alwaysOnTop('floating'), skipTaskbar, resizable false, hasShadow false, focusable false, `setIgnoreMouseEvents(true,{forward:true})` 기본, `setVisibleOnAllWorkspaces(true)` (mac)
- 트레이 메뉴: 보이기/숨기기, 말풍선 켜기/끄기, 로그인 시 자동 실행(`app.setLoginItemSettings`), 종료. 설정은 `userData/settings.json`
- 맥 `app.dock.hide()`, 단일 인스턴스 락
- [ ] geometry 테스트 TDD → 구현 → commit

### Task 5: 렌더러 (씬·행동 루프·말풍선·D-day 카드·클릭/드래그)

**Files:** Create `src/renderer/index.html`, `src/renderer/app.js`, `src/renderer/style.css`
- 씬: 투명 배경 WebGLRenderer(alpha), 약간 위에서 내려보는 원근 카메라, 따뜻한 키라이트+헤미+림, 바닥 그림자 원판
- 루프: 30fps 상한; document.hidden 또는 숨김 시 정지
- 행동: walk(목표 x 랜덤, 60px/s, moveTo) → 행동 하나(6~12s) → 반복; 매 선택 시 `getPhase(new Date())`
- 말풍선: `nextBubbleDelayMs` 타이머, 6초, used Set은 localStorage `used-YYYY-MM-DD`
- 클릭(캐릭터 위 mousedown→mouseup 이동 <4px): D-day 카드 토글 (남은 일·시간, 행사명·날짜·장소)
- 드래그: 캐릭터 잡고 이동 → moveTo, 놓으면 그 높이에서 계속
- hit-test: mousemove마다 캐릭터 화면 bbox(또는 카드/말풍선) 안이면 `setClickThrough(false)` 아니면 true
- [ ] xvfb에서 실행해 스크린샷 확인 → commit

### Task 6: 배포 (빌드·Actions·설치 안내)

**Files:** Create `.github/workflows/release.yml`, `build/icon.png`, `docs/install-guide.html`→PNG, `README.md`
- Actions: `v*` 태그 푸시 시 macos-latest(dmg arm64+x64), windows-latest(nsis) 빌드 후 릴리스 업로드 (`GH_TOKEN`)
- 설치 안내 이미지: 맥 '그래도 열기', 윈도우 '추가 정보→실행'
- README: 멘트 바꾸는 법(content.json), 새 버전 내는 법(태그)
- [ ] 로컬 `npm test` 통과, 가능하면 사용자 맥에서 dmg 빌드 확인 → commit
