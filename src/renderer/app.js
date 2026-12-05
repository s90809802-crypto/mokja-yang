// 양순장 — 렌더러: 3D 렌더, 행동 루프, 말풍선, 카드(D-day·공지·말씀·QT·타이머), 이름, 쓰다듬기
import * as THREE from 'three';
import { createSheep, COSTUME_LIST } from './sheep.js';
import { createStage } from './stage.js';

const S = window.Schedule;
const $ = (id) => document.getElementById(id);

// 브라우저에서 미리보기할 때 쓰는 가짜 브리지
async function fallbackBridge() {
  const content = await (await fetch('../../content.json')).json();
  const workArea = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };
  const noop = () => {};
  return {
    init: async () => ({ settings: { visible: true, bubbles: true }, workArea, size: { w: 340, h: 520 }, content, position: { x: 0, y: 0 } }),
    moveTo: noop, setClickThrough: noop, hide: noop, onState: noop, onContent: noop, onUpdate: noop,
    openDownload: noop, focus: noop, onIdle: noop, setCostume: noop,
  };
}

const bridge = window.pet || await fallbackBridge();
const init = await bridge.init();
let content = init.content;
let update = init.update || null;
let settings = init.settings;
let workArea = init.workArea;
const size = init.size;
const query = new URLSearchParams(location.search);
const now = () => (query.get('now') ? new Date(query.get('now')) : new Date());

// ---------- 저장 (이 컴퓨터에만) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 무시 */ } },
};
let userName = query.has('name') ? query.get('name') : store.get('name', '');

// ---------- 3D ----------
const CANVAS_W = 340, CANVAS_H = 300;
const canvas = $('stage');
const stage = createStage(canvas, CANVAS_W, CANVAS_H, Math.min(2, window.devicePixelRatio || 1), {
  target: 1.55, lift: 1.4, distance: 8.6,
});
const sheep = createSheep();
stage.scene.add(sheep.root);

// ---------- 클릭 영역 계산 ----------
const box = new THREE.Box3();
const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
let charRect = { left: 0, top: 0, right: 0, bottom: 0 };
function updateCharRect() {
  box.setFromObject(sheep.root.children[0]);
  const { min, max } = box;
  let i = 0;
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) corners[i++].set(x, y, z);
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  const top = window.innerHeight - CANVAS_H;
  for (const c of corners) {
    c.project(stage.camera);
    const px = (c.x + 1) / 2 * CANVAS_W;
    const py = top + (1 - c.y) / 2 * CANVAS_H;
    l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py);
  }
  const pad = 6;
  charRect = { left: l + pad, top: t + pad, right: r - pad, bottom: b - pad };
}

// 캐릭터 크기 (트레이 메뉴에서 작게/보통/크게)
const SIZE_SCALE = { small: 0.62, medium: 0.8, large: 1 };
let appliedSize = null;
function applySize(sz) {
  const key = SIZE_SCALE[sz] ? sz : 'small';
  if (key === appliedSize) return;
  appliedSize = key;
  sheep.root.scale.setScalar(SIZE_SCALE[key]);
  sheep.setFacing(0);
  sheep.setPose('idle', 0);
  sheep.root.updateMatrixWorld(true);
  stage.camera.updateMatrixWorld(true);
  updateCharRect();
  const gap = Math.round(window.innerHeight - charRect.top + 4);
  document.documentElement.style.setProperty('--head-gap', `${gap}px`);
}

// ---------- 위치 ----------
let pos = { ...init.position };
const floorY = () => workArea.y + workArea.height - size.h;
let homeY = floorY();
if (!window.pet) pos = { x: 0, y: 0 };
else { pos.y = homeY; bridge.moveTo(pos.x, pos.y); }

// ---------- 말풍선 ----------
const usedKey = () => `used-${S.dayKey(now())}`;
let bubbleTimer = null;
function showBubble(text, ms = 6000, force = false) {
  if (!settings.bubbles && !force) return;
  if (!$('card').classList.contains('hidden') || modalOpen()) return;
  $('bubble-text').textContent = text;
  $('bubble').classList.remove('hidden');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(hideBubble, ms);
}
function hideBubble() { $('bubble').classList.add('hidden'); }

function fromList(key) {
  const list = (content.lines && content.lines[key]) || [];
  return list.length ? list[Math.floor(Math.random() * list.length)] : '';
}

function lineFor(action) {
  const d = now();
  // 순장님 공지는 하루에 한 번 먼저 전한다
  const notice = S.activeNotice(d, content);
  const seenKey = `${S.dayKey(d)}|${notice}`;
  if (notice && store.get('noticeSeen', '') !== seenKey) {
    store.set('noticeSeen', seenKey);
    return { text: `📢 순장님 공지: ${notice}`, ms: 10000 };
  }
  if (d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25) && Math.random() < 0.35) {
    const x = fromList('christmas');
    if (x) return { text: S.addressLine(x, userName, Math.random), ms: 6000 };
  }
  const used = new Set(store.get(usedKey(), []));
  const a = action === 'walk' ? 'encourage' : action;
  const line = S.pickLine(S.getPhase(d, content), a, content, used, d, Math.random);
  store.set(usedKey(), [...used]);
  return { text: S.addressLine(line, userName, Math.random), ms: 6000 };
}
function speak(action) {
  const l = lineFor(action);
  showBubble(l.text, l.ms);
}

let nextBubbleAt = performance.now() + 8000; // 처음 켰을 때 8초 뒤 인사

// ---------- 행동 ----------
const state = { action: 'idle', until: 0, targetX: 0, t: 0 };
const rand = (a, b) => a + Math.random() * (b - a);
let idleAway = false;

function startAction(action, seconds, { silent = false } = {}) {
  state.action = action;
  state.until = performance.now() + seconds * 1000;
  sheep.setFacing(0);
  $('zzz').classList.toggle('hidden', action !== 'sleep');
  if (!silent && performance.now() >= nextBubbleAt && action !== 'walk') {
    speak(action);
    nextBubbleAt = performance.now() + S.nextBubbleDelayMs(Math.random);
  }
}

function chooseNext() {
  const d = now();
  sheep.setOutfit(S.outfitFor(d, content));
  const forced = query.get('pose');
  if (forced) return startAction(forced, 3600, { silent: true });
  if (timer.mode === 'focus') return startAction('study', 30, { silent: true });
  if (timer.mode === 'break') return startAction('rest', 30, { silent: true });
  if (idleAway && !timer.mode) return startAction('sleep', 30, { silent: true });
  const phase = S.getPhase(d, content);
  const action = S.pickAction(phase, d.getHours(), Math.random);
  if (action === 'sleep') return startAction('sleep', 60);
  if (state.action !== 'walk' && Math.random() < 0.65) {
    const minX = workArea.x, maxX = workArea.x + workArea.width - size.w;
    let target = pos.x + rand(150, 520) * (Math.random() < 0.5 ? -1 : 1);
    if (target < minX || target > maxX) target = pos.x - (target - pos.x);
    state.targetX = Math.min(Math.max(target, minX), maxX);
    return startAction('walk', 60);
  }
  startAction(action, action === 'study' ? rand(14, 24) : rand(7, 12));
}

const WALK_SPEED = 55; // px/s
function updateWalk(dt) {
  const dx = state.targetX - pos.x;
  if (Math.abs(dx) < 2) { state.until = 0; return; }
  pos.x += Math.sign(dx) * Math.min(Math.abs(dx), WALK_SPEED * dt);
  sheep.setFacing(Math.sign(dx));
  bridge.moveTo(Math.round(pos.x), Math.round(pos.y));
}

function react(action, seconds, text) {
  startAction(action, seconds, { silent: true });
  if (text) showBubble(text, 5000);
}

// ---------- 뽀모도로 (반복 횟수·공부·휴식 시간 설정) ----------
const P = window.Pomodoro;
let plan = P.clampPlan(store.get('pomoPlan', P.DEFAULT_PLAN));
const timer = { mode: null, startedAt: 0, lastPhase: null, lastRound: 0 };
function startPomodoro(p) {
  plan = P.clampPlan(p);
  store.set('pomoPlan', plan);
  Object.assign(timer, { mode: 'focus', startedAt: Date.now(), lastPhase: 'focus', lastRound: 1 });
  react('study', 30, `좋아! ${plan.focusMin}분 공부 · ${plan.breakMin}분 휴식 × ${plan.rounds}번, 같이 해 보자 📚`);
  updatePill();
}
function stopTimer() {
  timer.mode = null;
  state.until = 0;
  updatePill();
}
function updatePill(st = timer.mode ? P.pomodoroState(plan, timer.startedAt, Date.now()) : null) {
  const pill = $('pill');
  if (!st || st.phase === 'done') { pill.classList.add('hidden'); return; }
  pill.classList.remove('hidden');
  pill.classList.toggle('break', st.phase === 'break');
  $('pill-text').textContent = st.phase === 'focus'
    ? `📚 공부 ${P.formatMs(st.remainingMs)} 남음 · ${st.round}/${st.rounds}`
    : `☕ 휴식 ${P.formatMs(st.remainingMs)} 남음 · 다음 ${st.round + 1}/${st.rounds}`;
}
function tickTimer() {
  if (!timer.mode) return;
  const st = P.pomodoroState(plan, timer.startedAt, Date.now());
  if (st.phase !== timer.lastPhase || st.round !== timer.lastRound) {
    if (st.phase === 'break') {
      startAction('happy', 3, { silent: true });
      showBubble(`${st.round}/${st.rounds} 공부 끝! ${plan.breakMin}분 쉬자. ${fromList('studyDone').split('!').pop().trim() || '물 한 잔 어때?'}`, 10000, true);
    } else if (st.phase === 'focus') {
      startAction('study', 30, { silent: true });
      showBubble(`${st.round}번째 공부 시작! ${fromList('breakDone') || '다시 집중!'}`, 8000, true);
    } else {
      startAction('celebrate', 5, { silent: true });
      const call = S.nameCall(userName);
      showBubble(`${call ? `${call}, ` : ''}뽀모도로 ${st.rounds}번 다 끝! 정말 수고했어 🎉`, 12000, true);
    }
    timer.lastPhase = st.phase;
    timer.lastRound = st.round;
    if (!$('card').classList.contains('hidden')) fillCard();
  }
  timer.mode = st.phase === 'done' ? null : st.phase;
  updatePill(st);
}
function timerLabel() {
  if (!timer.mode) return `🍅 뽀모도로<br>${plan.focusMin}분 × ${plan.rounds}번`;
  return '⏹ 뽀모도로<br>누르면 그만';
}

// 뽀모도로 설정 창
const POMO_STEP = { rounds: 1, focusMin: 5, breakMin: 1 };
let draft = { ...plan };
function renderPomo() {
  for (const k of Object.keys(POMO_STEP)) $(`pomo-${k}`).textContent = draft[k];
  const t = P.totalMinutes(draft);
  $('pomo-total').textContent = `총 ${t >= 60 ? `${Math.floor(t / 60)}시간 ` : ''}${t % 60 ? `${t % 60}분` : ''}`.trim();
}
function openPomo() {
  toggleCard(false);
  hideBubble();
  draft = { ...plan };
  renderPomo();
  $('pomo').classList.remove('hidden');
  setIgnore(false);
}
function closePomo() { $('pomo').classList.add('hidden'); }
for (const btn of document.querySelectorAll('[data-step]')) {
  btn.addEventListener('click', () => {
    const k = btn.dataset.key;
    draft = P.clampPlan({ ...draft, [k]: draft[k] + Number(btn.dataset.step) * POMO_STEP[k] });
    renderPomo();
  });
}
$('pomo-start').addEventListener('click', () => { closePomo(); startPomodoro(draft); });
$('pomo-cancel').addEventListener('click', closePomo);

// ---------- QT 체크 ----------
const qtDays = () => new Set(store.get('qtDays', []));
function qtLabel() {
  const days = qtDays();
  const streak = S.qtStreak(days, now());
  if (days.has(S.dayKey(now()))) return { html: `✅ 오늘 QT 완료<br>${streak}일 연속!`, done: true };
  return { html: streak ? `📖 오늘 QT 했어!<br>(지금 ${streak}일 연속)` : '📖 오늘 QT 했어!<br>눌러서 체크', done: false };
}
function checkQT() {
  const days = qtDays();
  const key = S.dayKey(now());
  if (days.has(key)) return;
  days.add(key);
  store.set('qtDays', [...days].sort().slice(-400));
  const streak = S.qtStreak(days, now());
  toggleCard(false);
  const call = S.nameCall(userName);
  react('celebrate', 4, streak > 1
    ? `${call ? `${call}, ` : ''}QT ${streak}일 연속이야! 정말 멋지다 🎉`
    : `${call ? `${call}, ` : ''}오늘 QT 체크 완료! 말씀으로 시작했구나 🎉`);
}

// ---------- 카드 ----------
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
function fmtDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${m}월 ${d}일(${WEEK[new Date(y, m - 1, d).getDay()]})`;
}
function show(el, on) { el.classList.toggle('gone', !on); }
function fillCard() {
  const d = now();
  const phase = S.getPhase(d, content);
  const ev = content.event;
  const days = S.daysUntil(d, ev.start);
  $('card-name').textContent = ev.name;
  $('card-when').textContent = `${fmtDay(ev.start)} ~ ${fmtDay(ev.end)}`;
  $('card-place').textContent = ev.place;
  if (phase === 'retreat') {
    $('card-badge').textContent = '수련회 진행 중';
    $('card-dday').textContent = `${S.retreatDay(d, content)}일째`;
    $('card-left').textContent = '은혜 받고 있지?';
  } else if (phase === 'after') {
    $('card-badge').textContent = '수련회 끝';
    $('card-dday').textContent = '감사해요';
    $('card-left').textContent = '받은 은혜 잘 간직하자';
  } else {
    const [y, m, dd] = ev.start.split('-').map(Number);
    const ms = new Date(y, m - 1, dd) - d;
    const h = Math.floor((ms % 86400000) / 3600000);
    $('card-badge').textContent = phase === 'exam' ? '시험 기간' : '카운트다운';
    $('card-dday').textContent = days === 0 ? 'D-DAY' : `D-${days}`;
    $('card-left').textContent = `${Math.floor(ms / 86400000)}일 ${h}시간 남았어`;
  }
  $('card-note').textContent = phase === 'exam' ? `시험 기간 화이팅! (${fmtDay(content.examWeek.end)}까지)` : '';

  const notice = S.activeNotice(d, content);
  $('card-notice-text').textContent = notice || '';
  show($('card-notice'), !!notice);

  const evs = S.upcomingEvents(d, content);
  const evBox = $('card-events');
  evBox.replaceChildren(...evs.map((e) => {
    const row = document.createElement('div');
    row.className = 'ev';
    const n = document.createElement('span');
    n.textContent = `${e.name} · ${fmtDay(e.date)}`;
    const b = document.createElement('b');
    b.textContent = e.days === 0 ? '오늘!' : `D-${e.days}`;
    row.append(n, b);
    return row;
  }));
  show(evBox, evs.length > 0);

  const v = S.verseFor(d, content);
  if (v) {
    $('card-verse-text').textContent = v.text;
    $('card-verse-ref').textContent = `${v.ref}${content.versesNote ? ` · ${content.versesNote.replace('성경 본문: ', '')}` : ''}`;
  }
  show($('card-verse'), !!v);

  const qt = qtLabel();
  $('card-qt').innerHTML = qt.html;
  $('card-qt').classList.toggle('done', qt.done);
  $('card-timer').innerHTML = timerLabel();
  $('card-timer').classList.toggle('running', !!timer.mode);
}
let cardTimer = null;
function toggleCard(force) {
  const card = $('card');
  const open = force ?? card.classList.contains('hidden');
  if (open) {
    fillCard();
    hideBubble();
    card.classList.remove('hidden');
    clearTimeout(cardTimer);
    cardTimer = setTimeout(() => toggleCard(false), 20000);
  } else {
    card.classList.add('hidden');
  }
}
$('card-close').addEventListener('click', () => toggleCard(false));
$('card-hide').addEventListener('click', () => { toggleCard(false); bridge.hide(); });
$('card-update').addEventListener('click', () => { toggleCard(false); bridge.openDownload(); });
$('card-qt').addEventListener('click', checkQT);
$('card-timer').addEventListener('click', () => {
  if (timer.mode) { stopTimer(); toggleCard(false); showBubble('뽀모도로 그만! 여기까지도 잘했어.', 4000, true); return; }
  openPomo();
});
$('card-rename').addEventListener('click', () => { toggleCard(false); openAsk(); });
$('card-costume').addEventListener('click', () => {
  const i = COSTUME_LIST.findIndex((c) => c.key === (settings.costume || 'hoodie'));
  const next = COSTUME_LIST[(i + 1) % COSTUME_LIST.length];
  settings.costume = next.key;
  sheep.setCostume(next.key);
  bridge.setCostume(next.key);
  toggleCard(false);
  react('happy', 2.5, `${next.label} 어때? 잘 어울려? 😎`);
});

function announceUpdate(u) {
  const isNew = !update;
  update = u;
  $('card-update').textContent = `새 버전 받기 (v${u.version})`;
  $('card-update').classList.remove('gone');
  if (isNew) setTimeout(() => showBubble(`새 버전(v${u.version})이 나왔어! 나를 눌러서 받아 줘 🐑`, 10000), 3000);
}
bridge.onUpdate(announceUpdate);
if (init.update) { update = null; announceUpdate(init.update); }
if (query.get('update')) { update = null; announceUpdate({ version: query.get('update') }); }

bridge.onContent((c) => {
  content = c;
  if (!$('card').classList.contains('hidden')) fillCard();
});

bridge.onState((s) => {
  const wasFloor = pos.y === homeY;
  settings = s.settings;
  applySize(settings.size);
  sheep.setCostume(settings.costume);
  workArea = s.workArea;
  homeY = floorY();
  if (wasFloor || pos.y > homeY) pos.y = homeY;
  pos.x = Math.min(Math.max(pos.x, workArea.x), workArea.x + workArea.width - size.w);
  bridge.moveTo(pos.x, pos.y);
  if (!settings.bubbles) hideBubble();
});

// 자리를 비우면 졸고, 돌아오면 반겨 준다
bridge.onIdle((away) => {
  if (away === idleAway) return;
  idleAway = away;
  if (away) { if (!timer.mode) startAction('sleep', 30, { silent: true }); return; }
  react('happy', 3, S.addressLine(fromList('welcome') || '어서 와!', userName, Math.random));
});

// ---------- 이름 묻기 ----------
function openAsk() {
  toggleCard(false);
  hideBubble();
  $('ask-input').value = userName || '';
  $('ask-error').textContent = '';
  $('ask').classList.remove('hidden');
  setIgnore(false);
  bridge.focus();
  setTimeout(() => $('ask-input').focus(), 50);
}
function closeAsk() {
  $('ask').classList.add('hidden');
  store.set('asked', true);
}
function submitAsk() {
  const v = $('ask-input').value.trim();
  if (!v) { $('ask-error').textContent = '이름을 한 글자 이상 적어 줘!'; return; }
  userName = v;
  store.set('name', v);
  closeAsk();
  react('happy', 3, `${S.nameCall(v)}, 반가워! 앞으로 잘 부탁해 🐑`);
}
$('ask-ok').addEventListener('click', submitAsk);
$('ask-later').addEventListener('click', closeAsk);
$('ask-input').addEventListener('input', () => { $('ask-error').textContent = ''; });
$('ask-input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) submitAsk(); });

// ---------- 쓰다듬기 하트 ----------
function hearts() {
  const box = $('hearts');
  for (let i = 0; i < 4; i++) {
    const h = document.createElement('span');
    h.className = 'heart';
    h.textContent = ['💗', '💕', '🤍'][i % 3];
    h.style.left = `${(charRect.left + charRect.right) / 2 - 10 + rand(-30, 30)}px`;
    h.style.top = `${charRect.top + rand(0, 30)}px`;
    h.style.animationDelay = `${i * 0.15}s`;
    box.append(h);
    setTimeout(() => h.remove(), 2000);
  }
}
const pat = { dist: 0, since: 0, lastX: null, lastY: null, cooldown: 0 };
function trackPat(x, y) {
  const t = performance.now();
  if (!inRect(x, y, charRect)) { pat.lastX = null; return; }
  if (pat.lastX !== null) {
    if (t - pat.since > 1500) { pat.dist = 0; pat.since = t; }
    pat.dist += Math.hypot(x - pat.lastX, y - pat.lastY);
  } else { pat.since = t; pat.dist = 0; }
  pat.lastX = x; pat.lastY = y;
  if (pat.dist > 350 && t > pat.cooldown) {
    pat.dist = 0;
    pat.cooldown = t + 6000;
    hearts();
    react('happy', 2.5, fromList('pat') || '헤헤');
  }
}

// ---------- 클릭 통과 / 클릭 / 드래그 ----------
const modalOpen = () => !$('ask').classList.contains('hidden') || !$('pomo').classList.contains('hidden');
const inRect = (x, y, r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
function overInteractive(x, y) {
  if (inRect(x, y, charRect)) return true;
  for (const id of ['card', 'ask', 'pomo']) {
    const el = $(id);
    if (!el.classList.contains('hidden') && inRect(x, y, el.getBoundingClientRect())) return true;
  }
  return false;
}
let ignoring = true;
function setIgnore(v) {
  if (v === ignoring) return;
  ignoring = v;
  bridge.setClickThrough(v);
}

const drag = { active: false, moved: false, sx: 0, sy: 0, px: 0, py: 0 };
window.addEventListener('mousemove', (e) => {
  if (drag.active) {
    const dx = e.screenX - drag.sx, dy = e.screenY - drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    if (drag.moved) {
      pos.x = Math.min(Math.max(drag.px + dx, workArea.x), workArea.x + workArea.width - size.w);
      pos.y = Math.max(Math.min(drag.py + dy, homeY), workArea.y);
      bridge.moveTo(Math.round(pos.x), Math.round(pos.y));
    }
    return;
  }
  if (!modalOpen()) setIgnore(!overInteractive(e.clientX, e.clientY));
  trackPat(e.clientX, e.clientY);
});
window.addEventListener('mouseleave', () => { if (!drag.active && !modalOpen()) setIgnore(true); });
window.addEventListener('mousedown', (e) => {
  if (!inRect(e.clientX, e.clientY, charRect)) return;
  if (modalOpen()) return;
  Object.assign(drag, { active: true, moved: false, sx: e.screenX, sy: e.screenY, px: pos.x, py: pos.y });
  state.action = 'idle';
  state.until = performance.now() + 4000;
  sheep.setFacing(0);
});
window.addEventListener('mouseup', () => {
  if (!drag.active) return;
  drag.active = false;
  if (!drag.moved) toggleCard();
  else state.until = performance.now() + 2500;
});

// ---------- 루프 ----------
let last = performance.now();
let lastRender = 0;
let lastRect = 0;
let lastTick = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  if (!settings.visible) { last = nowMs; return; }
  if (nowMs - lastRender < 1000 / 30) return;
  const dt = Math.min(0.25, (nowMs - last) / 1000);
  last = nowMs;
  lastRender = nowMs;
  state.t += dt;

  if (nowMs - lastTick > 1000) {
    lastTick = nowMs;
    tickTimer();

  }
  const panelOpen = !$('card').classList.contains('hidden') || modalOpen();
  if (panelOpen && state.action === 'walk') { state.action = 'idle'; state.until = nowMs + 2000; }
  if (panelOpen && nowMs >= state.until) state.until = nowMs + 2000;
  if (!drag.active) {
    if (nowMs >= state.until) chooseNext();
    if (state.action === 'walk') updateWalk(dt);
    else if (nowMs >= nextBubbleAt && !['sleep', 'study'].includes(state.action) && settings.bubbles && !timer.mode) {
      speak(state.action);
      nextBubbleAt = nowMs + S.nextBubbleDelayMs(Math.random);
    }
  }
  sheep.setPose(drag.active && drag.moved ? 'walk' : state.action, state.t);
  stage.render();
  if (nowMs - lastRect > 200) { updateCharRect(); lastRect = nowMs; }
}
sheep.setCostume(query.get('costume') || settings.costume);
sheep.setOutfit(S.outfitFor(now(), content));
applySize(query.get('size') || settings.size);
requestAnimationFrame(frame);

// 처음 켰을 때 이름 묻기
if (!userName && !store.get('asked', false) && !query.has('noask')) setTimeout(openAsk, 2500);

if (query.get('card')) toggleCard(true);
if (query.get('ask')) openAsk();
if (query.get('bubble')) { nextBubbleAt = Infinity; showBubble(query.get('bubble'), 1e9, true); }
if (query.get('hearts')) setTimeout(hearts, 300);
if (query.get('pomo')) openPomo();
if (query.get('pomoRun')) { startPomodoro({ rounds: 4, focusMin: 25, breakMin: 5 }); if (query.get('pomoRun') === 'break') timer.startedAt -= 26 * 60e3; }
window.__ready = true;
