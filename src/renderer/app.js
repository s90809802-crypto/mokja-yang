// 양순장 — 렌더러: 3D 렌더, 행동 루프, 말풍선, 카드(D-day·공지·말씀·QT·타이머), 이름, 쓰다듬기
import * as THREE from 'three';
import { createSheep, COSTUME_LIST } from './sheep.js';
import { createStandee, IMAGE_STATES } from './standee.js';
import { prepareImage, repairImage } from './imageprep.js';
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
    openDownload: noop, focus: noop, onIdle: noop, setCostume: noop, setBubbles: noop, setSize: noop, setCustomLook: noop, onOpenSettings: noop,
    pickImage: async () => null, pickSounds: async () => [], loadSound: async () => null, deleteSound: async () => true, saveImage: async () => true, clearImage: async () => true,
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
const VARIANT = query.get('variant') || init.variant || 'sunjang';
const PF = window.Prefs;
const DEFAULT_PREFS = { freq: 'normal', dur: 6000, quiet: { on: false, from: 23, to: 7 }, lines: [], ddays: [], mainId: null, sound: true,
  sounds: [], lineSounds: {}, snd: { on: true, vol: 0.8, quiet: true, focus: true } };
let prefs = { ...DEFAULT_PREFS, ...store.get('prefs', {}) };
prefs.sounds = (prefs.sounds || []).map((x) => window.Sounds.normalizeSound(x));
prefs.snd = { ...DEFAULT_PREFS.snd, ...(prefs.snd || {}) };
const savePrefs = () => store.set('prefs', prefs);

// ---------- 내 소리 재생 ----------
const SD = window.Sounds;
const soundUrls = new Map();
let nowPlaying = null;
let lastSoundAt = 0;
const soundLastAt = {};
const appStartedAt = Date.now();
async function soundUrl(s) {
  if (!soundUrls.has(s.id)) soundUrls.set(s.id, await bridge.loadSound(s.id, s.ext));
  return soundUrls.get(s.id);
}
function stopSound() {
  if (nowPlaying) { try { nowPlaying.pause(); } catch { /* 이미 멈춤 */ } nowPlaying = null; }
  for (const b of document.querySelectorAll('.round-btn.playing')) { b.classList.remove('playing'); b.textContent = '▶'; }
}
// preview: 설정 창에서 미리 듣기 (켜짐/조용한 시간과 상관없이)
async function playSound(s, force = false, preview = false) {
  if (!s) return false;
  if (!preview) {
    if (!prefs.snd.on || !settings.visible) return false;
    if (prefs.snd.quiet && PF.inQuietHours(now(), prefs.quiet)) return false;
    if (!force && Date.now() - lastSoundAt < 2500) return false;
  }
  lastSoundAt = Date.now();
  soundLastAt[s.id] = Date.now();
  const url = await soundUrl(s);
  if (!url) return false;
  stopSound();
  const a = new Audio(url);
  a.volume = Math.min(1, prefs.snd.vol * s.vol);
  nowPlaying = a;
  a.addEventListener('ended', () => { if (nowPlaying === a) stopSound(); });
  a.play().catch(() => {});
  return a;
}
// 상황에 맞는 소리를 하나 골라 튼다. 튼 소리가 있으면 true
function fireSound(event) {
  if (prefs.snd.focus && typeof timer !== 'undefined' && timer.mode === 'focus' && !timer.clock.pausedAt && !['focus', 'brk', 'done'].includes(event)) return false;
  const s = SD.pickSound(prefs.sounds, event, Math.random);
  if (!s) return false;
  if (Date.now() - lastSoundAt < 2500 && !['focus', 'brk', 'done'].includes(event)) return false;
  playSound(s, true);
  return true;
}
setInterval(() => {
  const due = SD.dueByInterval(prefs.sounds, soundLastAt, appStartedAt, Date.now());
  if (!due.length) return;
  for (const d of due) soundLastAt[d.id] = Date.now();
  if (prefs.snd.focus && timer.mode === 'focus' && !timer.clock.pausedAt) return;
  playSound(due[Math.floor(Math.random() * due.length)]);
}, 20000);
setTimeout(() => fireSound('hello'), 1500);

// ---------- 3D ----------
const CANVAS_W = 340, CANVAS_H = 300;
const canvas = $('stage');
const stage = createStage(canvas, CANVAS_W, CANVAS_H, Math.min(2, window.devicePixelRatio || 1), {
  target: 1.55, lift: 1.4, distance: 8.6,
});
const sheep = createSheep();
const standee = createStandee();
let pet = sheep;
stage.scene.add(pet.root);

// ---------- 클릭 영역 계산 ----------
const box = new THREE.Box3();
const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
let charRect = { left: 0, top: 0, right: 0, bottom: 0 };
function updateCharRect() {
  box.setFromObject(pet.root.children[0]);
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
  pet.root.scale.setScalar(SIZE_SCALE[key]);
  pet.setFacing(0);
  pet.setPose('idle', 0);
  pet.root.updateMatrixWorld(true);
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
function showBubble(text, ms = prefs.dur, force = false, meta = null) {
  if (!settings.bubbles && !force) return;
  if (!$('card').classList.contains('hidden') || modalOpen()) return;
  $('bubble-text').textContent = text;
  $('bubble').classList.remove('hidden');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(hideBubble, ms);
  // 소리: 이 말에 붙인 소리 → 내 말 소리 → 말풍선 소리
  const lineSnd = meta && meta.line ? window.Sounds.soundForLine(prefs.lineSounds, prefs.sounds, meta.line) : null;
  if (lineSnd) playSound(lineSnd, true);
  else if (!(meta && meta.mine && fireSound('mine'))) fireSound('bubble');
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
  const mine = PF.pickCustomLine(prefs.lines, Math.random);
  if (mine && action !== 'sleep') return { text: S.addressLine(mine, userName, Math.random), ms: prefs.dur, meta: { mine: true, line: mine } };
  const used = new Set(store.get(usedKey(), []));
  const a = action === 'walk' ? 'encourage' : action;
  const line = S.pickLine(S.getPhase(d, content), a, content, used, d, Math.random);
  store.set(usedKey(), [...used]);
  return { text: S.addressLine(line, userName, Math.random), ms: prefs.dur };
}
function speak(action) {
  const l = lineFor(action);
  showBubble(l.text, l.ms, false, l.meta || null);
}

let nextBubbleAt = performance.now() + 8000; // 처음 켰을 때 8초 뒤 인사

// ---------- 행동 ----------
const state = { action: 'idle', until: 0, targetX: 0, t: 0 };
const rand = (a, b) => a + Math.random() * (b - a);
let idleAway = false;

function startAction(action, seconds, { silent = false } = {}) {
  state.action = action;
  state.until = performance.now() + seconds * 1000;
  pet.setFacing(0);
  $('zzz').classList.toggle('hidden', action !== 'sleep');
  if (action === 'happy' || action === 'celebrate') fireSound('happy');
  if (!silent && performance.now() >= nextBubbleAt && action !== 'walk' && !PF.inQuietHours(now(), prefs.quiet)) {
    speak(action);
    nextBubbleAt = performance.now() + PF.bubbleDelayMs(prefs.freq, Math.random);
  }
}

function chooseNext() {
  const d = now();
  sheep.setOutfit(S.outfitFor(d, content));
  const forced = query.get('pose');
  if (forced) return startAction(forced, 3600, { silent: true });
  if (timer.mode && timer.clock.pausedAt) return startAction('idle', 30, { silent: true });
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
  pet.setFacing(Math.sign(dx));
  bridge.moveTo(Math.round(pos.x), Math.round(pos.y));
}

function react(action, seconds, text) {
  startAction(action, seconds, { silent: true });
  if (text) showBubble(text, 5000);
}

// ---------- 뽀모도로 (반복 횟수·공부·휴식 시간 설정) ----------
const P = window.Pomodoro;
let plan = P.clampPlan(store.get('pomoPlan', P.DEFAULT_PLAN));
const timer = { mode: null, clock: P.startTimer(0), lastPhase: null, lastRound: 0 };
const pomoState = () => P.timerState(plan, timer.clock, Date.now());
function startPomodoro(p) {
  plan = P.clampPlan(p);
  store.set('pomoPlan', plan);
  Object.assign(timer, { mode: 'focus', clock: P.startTimer(Date.now()), lastPhase: 'focus', lastRound: 1 });
  if (!fireSound('focus')) chime('up');
  react('study', 30, `좋아! ${plan.focusMin}분 공부 · ${plan.breakMin}분 휴식 × ${plan.rounds}번, 같이 해 보자 📚`);
  updatePill();
}
function stopTimer() {
  timer.mode = null;
  state.until = 0;
  updatePill();
}
function updatePill(st = timer.mode ? pomoState() : null) {
  const pill = $('pill');
  if (!st || st.phase === 'done') { pill.classList.add('hidden'); return; }
  pill.classList.remove('hidden');
  pill.classList.toggle('break', st.phase === 'break');
  pill.classList.toggle('paused', st.paused);
  const what = st.phase === 'focus' ? `공부 ${P.formatMs(st.remainingMs)} 남음 · ${st.round}/${st.rounds}` : `휴식 ${P.formatMs(st.remainingMs)} 남음 · 다음 ${st.round + 1}/${st.rounds}`;
  $('pill-text').textContent = st.paused ? `⏸ 멈춤 · ${what}` : `${st.phase === 'focus' ? '📚' : '☕'} ${what}`;
  $('pill-pause').textContent = st.paused ? '▶' : '⏸';
  $('pill-pause').setAttribute('aria-label', st.paused ? '이어서 하기' : '잠시 멈춤');
}
function togglePause() {
  if (!timer.mode) return;
  if (timer.clock.pausedAt) {
    timer.clock = P.resumeTimer(timer.clock, Date.now());
    react(timer.mode === 'focus' ? 'study' : 'rest', 30, timer.mode === 'focus' ? '다시 시작! 집중 모드 📚' : '휴식 이어서 할게 ☕');
  } else {
    timer.clock = P.pauseTimer(timer.clock, Date.now());
    react('idle', 30, '잠깐 멈췄어. 준비되면 ▶ 눌러 줘!');
  }
  updatePill();
  if (!$('card').classList.contains('hidden')) fillCard();
}
function stopPomodoro() {
  stopTimer();
  toggleCard(false);
  showBubble('뽀모도로 그만! 여기까지도 잘했어.', 4000, true);
}
$('pill-pause').addEventListener('click', togglePause);
$('pill-stop').addEventListener('click', stopPomodoro);
function tickTimer() {
  if (!timer.mode) return;
  const st = pomoState();
  if (st.paused) { updatePill(st); return; }
  if (st.phase !== timer.lastPhase || st.round !== timer.lastRound) {
    const ev = st.phase === 'focus' ? 'focus' : st.phase === 'break' ? 'brk' : 'done';
    if (!fireSound(ev)) chime(st.phase === 'focus' ? 'up' : 'down');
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
  const st = pomoState();
  const stop = '<button class="timer-stop" data-stop="1">그만하기</button>';
  return st.paused ? `▶ 이어서 하기<br>${P.formatMs(st.remainingMs)} 남음${stop}` : `⏸ 잠시 멈춤<br>${P.formatMs(st.remainingMs)} 남음${stop}`;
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
  const ev = PF.mainEvent(content, prefs.ddays, prefs.mainId);
  const days = S.daysUntil(d, ev.start);
  $('card-name').textContent = ev.name;
  $('card-when').textContent = ev.start === ev.end ? fmtDay(ev.start) : `${fmtDay(ev.start)} ~ ${fmtDay(ev.end)}`;
  $('card-place').textContent = ev.place || '';
  if (ev.mine) {
    $('card-badge').textContent = '내 D-day';
    $('card-dday').textContent = days > 0 ? `D-${days}` : days === 0 ? 'D-DAY' : `D+${-days}`;
    $('card-left').textContent = days > 0 ? `${days}일 남았어` : days === 0 ? '바로 오늘이야!' : `${-days}일 지났어`;
  } else if (phase === 'retreat') {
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

  const evs = PF.allEvents(d, content, prefs.ddays, 3).filter((e) => !(ev.mine && e.id === prefs.mainId))
    .concat(ev.mine && S.daysUntil(d, content.event.start) >= 0 ? [{ name: content.event.short, date: content.event.start, days: S.daysUntil(d, content.event.start) }] : [])
    .sort((a, b) => a.days - b.days).slice(0, 3);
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
  $('card-qt').innerHTML = qt.done ? `${qt.html}<button class="qt-undo" data-undo="1">되돌리기</button>` : qt.html;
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
$('card-qt').addEventListener('click', (e) => {
  if (e.target.dataset.undo) {
    const days = qtDays();
    days.delete(S.dayKey(now()));
    store.set('qtDays', [...days].sort());
    fillCard();
    return;
  }
  checkQT();
});
$('card-timer').addEventListener('click', (e) => {
  if (timer.mode && e.target.dataset.stop) { stopPomodoro(); return; }
  if (timer.mode) { togglePause(); return; }
  openPomo();
});
$('card-settings').addEventListener('click', () => openSettings('dday'));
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
  if (VARIANT === 'custom') document.querySelector('.ask-title').innerHTML = '안녕! 나는 너의 <b>그림펫</b>이야 🐾';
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
    fireSound('pat');
    react('happy', 2.5, fromList('pat') || '헤헤');
  }
}

// ---------- 클릭 통과 / 클릭 / 드래그 ----------
const modalOpen = () => ['ask', 'pomo', 'settings'].some((id) => !$(id).classList.contains('hidden'));
const inRect = (x, y, r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
function overInteractive(x, y) {
  if (inRect(x, y, charRect)) return true;
  for (const id of ['card', 'ask', 'pomo', 'settings', 'bubble', 'pill']) {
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

const hover = { until: 0 };
$('bubble').addEventListener('click', hideBubble);
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const id of ['settings', 'pomo', 'ask']) $(id).classList.add('hidden');
  toggleCard(false);
});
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
  // 마우스를 올리면 걷다가 멈춰서 쳐다본다 (클릭하기 쉽게)
  if (inRect(e.clientX, e.clientY, charRect) && !timer.mode) {
    hover.until = performance.now() + 2500;
    if (state.action === 'walk') { state.action = 'idle'; state.until = hover.until; pet.setFacing(0); }
  }
});
window.addEventListener('mouseleave', () => { if (!drag.active && !modalOpen()) setIgnore(true); });
window.addEventListener('mousedown', (e) => {
  if (!inRect(e.clientX, e.clientY, charRect)) return;
  if (modalOpen()) return;
  Object.assign(drag, { active: true, moved: false, sx: e.screenX, sy: e.screenY, px: pos.x, py: pos.y });
  state.action = 'idle';
  state.until = performance.now() + 4000;
  pet.setFacing(0);
});
window.addEventListener('mouseup', () => {
  if (!drag.active) return;
  drag.active = false;
  if (!drag.moved) { fireSound('click'); toggleCard(); }
  else state.until = performance.now() + 2500;
});

// ---------- 캐릭터 바꾸기 (원래 캐릭터 ↔ 내 그림) ----------
let images = { ...(init.images || {}) };
async function useCharacter() {
  const want = VARIANT === 'custom' && images.base ? standee : sheep;
  if (want === standee) await standee.setImages(images);
  if (want !== pet) {
    stage.scene.remove(pet.root);
    pet = want;
    stage.scene.add(pet.root);
  }
  appliedSize = null;
  applySize(settings.size);
  // 내 그림 캐릭터일 때는 옷 바꾸기를 모두 감춘다 (카드 단추, 설정, 메뉴 막대)
  show($('card-costume'), pet === sheep);
  bridge.setCustomLook(pet === standee);
}

// ---------- 작은 알림음 ----------
let audio = null;
function chime(kind = 'up') {
  if (!prefs.sound) return;
  try {
    audio ||= new AudioContext();
    const notes = kind === 'up' ? [659.25, 880] : [880, 659.25];
    notes.forEach((f, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t0 = audio.currentTime + i * 0.16;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
      o.connect(g).connect(audio.destination);
      o.start(t0);
      o.stop(t0 + 0.5);
    });
  } catch { /* 소리 못 냄 */ }
}

// ---------- 설정 창 ----------
let settingsTab = 'dday';
function openSettings(tab = settingsTab) {
  toggleCard(false);
  hideBubble();
  for (const id of ['ask', 'pomo']) $(id).classList.add('hidden');
  $('settings').classList.remove('hidden');
  setIgnore(false);
  bridge.focus();
  selectTab(tab);
}
function closeSettings() { $('settings').classList.add('hidden'); }
function selectTab(tab) {
  settingsTab = tab;
  for (const b of document.querySelectorAll('.tab')) b.classList.toggle('on', b.dataset.tab === tab);
  for (const p of document.querySelectorAll('.pane')) p.classList.toggle('on', p.dataset.pane === tab);
  ({ dday: renderDday, bubble: renderBubble, pomo: renderPomoPane, sound: renderSound, character: renderCharacter })[tab]();
}
for (const b of document.querySelectorAll('.tab')) b.addEventListener('click', () => selectTab(b.dataset.tab));
$('settings-close').addEventListener('click', closeSettings);
bridge.onOpenSettings((tab) => openSettings(tab || 'dday'));

function itemRow({ text, sub, on, onPick, onDelete }) {
  const row = document.createElement('div');
  row.className = `item${on ? ' on' : ''}`;
  const g = document.createElement('span');
  g.className = 'grow';
  g.textContent = text;
  if (onPick) {
    // 줄 전체를 눌러서 고를 수 있게 (글자만 눌러야 하던 문제)
    row.classList.add('pickable');
    row.setAttribute('role', 'radio');
    row.setAttribute('aria-checked', on ? 'true' : 'false');
    row.tabIndex = 0;
    const dot = document.createElement('i');
    dot.className = 'dot';
    row.append(dot);
    row.addEventListener('click', (e) => { if (!e.target.closest('.x, select')) onPick(); });
    row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } });
  }
  row.append(g);
  if (sub) { const b = document.createElement('b'); b.className = 'dd'; b.textContent = sub; row.append(b); }
  if (onDelete) {
    const x = document.createElement('button');
    x.className = 'x';
    x.setAttribute('aria-label', `${text} 지우기`);
    x.textContent = '×';
    x.addEventListener('click', onDelete);
    row.append(x);
  }
  return row;
}
const ddLabel = (iso) => { const n = S.daysUntil(now(), iso); return n > 0 ? `D-${n}` : n === 0 ? 'D-DAY' : `D+${-n}`; };

// D-day
function renderDday() {
  const box = $('dday-list');
  const rows = [itemRow({
    text: `⛪ ${content.event.name}`, sub: ddLabel(content.event.start), on: !prefs.mainId,
    onPick: () => { prefs.mainId = null; savePrefs(); renderDday(); },
  })];
  for (const e of prefs.ddays) {
    rows.push(itemRow({
      text: `${e.name} · ${fmtDay(e.date)}`, sub: ddLabel(e.date), on: prefs.mainId === e.id,
      onPick: () => { prefs.mainId = e.id; savePrefs(); renderDday(); if (!$('card').classList.contains('hidden')) fillCard(); },
      onDelete: () => {
        prefs.ddays = prefs.ddays.filter((x) => x.id !== e.id);
        if (prefs.mainId === e.id) prefs.mainId = null;
        savePrefs(); renderDday();
      },
    }));
  }
  if (!prefs.ddays.length) {
    const tip = document.createElement('div');
    tip.className = 'ask-sub';
    tip.textContent = '아래에서 D-day를 추가하면, 여기서 눌러서 큰 숫자로 보여 줄 것을 바꿀 수 있어요.';
    rows.push(tip);
  }
  box.replaceChildren(...rows);
  if (!$('dday-date').value) $('dday-date').value = S.dayKey(new Date(Date.now() + 7 * 86400000));
}
$('dday-add').addEventListener('click', () => {
  const e = { id: `d${Date.now()}`, name: $('dday-name').value.trim(), date: $('dday-date').value };
  if (!PF.validDday(e)) { $('dday-error').textContent = '이름과 날짜를 모두 넣어 줘!'; return; }
  prefs.ddays = [...prefs.ddays, e].slice(-20);
  if (prefs.ddays.length === 1) prefs.mainId = e.id;
  savePrefs();
  $('dday-name').value = '';
  $('dday-error').textContent = '';
  renderDday();
});
for (const id of ['dday-name', 'dday-date']) $(id).addEventListener('input', () => { $('dday-error').textContent = ''; });

// 말풍선
function segSelect(id, value, onPick) {
  for (const b of $(id).querySelectorAll('button')) {
    b.classList.toggle('on', String(b.dataset.v) === String(value));
    b.onclick = () => onPick(b.dataset.v);
  }
}
const hourLabel = (h) => `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}시`;
for (const id of ['q-from', 'q-to']) {
  $(id).replaceChildren(...Array.from({ length: 24 }, (_, h) => new Option(hourLabel(h), h)));
}
function renderBubble() {
  $('b-on').checked = settings.bubbles;
  segSelect('b-freq', prefs.freq, (v) => { prefs.freq = v; savePrefs(); nextBubbleAt = performance.now() + PF.bubbleDelayMs(v, Math.random); renderBubble(); });
  segSelect('b-dur', prefs.dur, (v) => { prefs.dur = Number(v); savePrefs(); renderBubble(); });
  $('q-on').checked = prefs.quiet.on;
  $('q-from').value = prefs.quiet.from;
  $('q-to').value = prefs.quiet.to;
  $('q-from').disabled = $('q-to').disabled = !prefs.quiet.on;
  $('q-desc').textContent = prefs.quiet.on ? `(${hourLabel(prefs.quiet.from)}~${hourLabel(prefs.quiet.to)} 말 안 걸기)` : '(수업·잠자는 시간 등)';
  $('my-lines').replaceChildren(...prefs.lines.map((l, i) => {
    const row = itemRow({
      text: `💬 ${l}`,
      onDelete: () => {
        prefs.lines = prefs.lines.filter((_, j) => j !== i);
        delete prefs.lineSounds[l];
        savePrefs(); renderBubble();
      },
    });
    if (prefs.sounds.length) {
      // 이 말이 나올 때 틀 소리
      const sel = document.createElement('select');
      sel.className = 'line-snd';
      sel.title = '이 말이 나올 때 틀 소리';
      sel.append(new Option('🔇 소리 없음', ''), ...prefs.sounds.map((x) => new Option(`🔊 ${x.name}`, x.id)));
      sel.value = prefs.lineSounds[l] || '';
      sel.addEventListener('change', () => {
        if (sel.value) prefs.lineSounds[l] = sel.value; else delete prefs.lineSounds[l];
        savePrefs();
        const x = prefs.sounds.find((y) => y.id === sel.value);
        if (x) playSound(x, true, true);
      });
      row.insertBefore(sel, row.lastChild);
    }
    return row;
  }));
}
$('b-on').addEventListener('change', () => { settings.bubbles = $('b-on').checked; bridge.setBubbles(settings.bubbles); });
$('q-on').addEventListener('change', () => { prefs.quiet = { ...prefs.quiet, on: $('q-on').checked }; savePrefs(); renderBubble(); });
for (const id of ['q-from', 'q-to']) {
  $(id).addEventListener('change', () => {
    prefs.quiet = { ...prefs.quiet, from: Number($('q-from').value), to: Number($('q-to').value) };
    savePrefs(); renderBubble();
  });
}
function addLine() {
  const v = $('line-input').value.trim();
  if (!v) return;
  prefs.lines = [...prefs.lines, v].slice(-30);
  savePrefs();
  $('line-input').value = '';
  renderBubble();
}
$('line-add').addEventListener('click', addLine);
$('line-input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) addLine(); });
$('b-preview').addEventListener('click', () => {
  closeSettings();
  const l = lineFor('encourage');
  showBubble(l.text, prefs.dur, true);
});

// 뽀모도로
let sdraft = { ...plan };
function renderPomoPane() {
  sdraft = { ...plan };
  paintPomo();
  $('p-sound').checked = prefs.sound;
}
function paintPomo() {
  for (const k of Object.keys(POMO_STEP)) $(`s-${k}`).textContent = sdraft[k];
  const t = P.totalMinutes(sdraft);
  $('s-total').textContent = `총 ${t >= 60 ? `${Math.floor(t / 60)}시간 ` : ''}${t % 60 ? `${t % 60}분` : ''}`.trim();
  $('p-start').textContent = timer.mode ? '지금 하던 건 그만하고 새로 시작' : '이 설정으로 시작';
}
for (const btn of document.querySelectorAll('[data-skey]')) {
  btn.addEventListener('click', () => {
    const k = btn.dataset.skey;
    sdraft = P.clampPlan({ ...sdraft, [k]: sdraft[k] + Number(btn.dataset.step) * POMO_STEP[k] });
    plan = { ...sdraft };
    store.set('pomoPlan', plan);
    paintPomo();
  });
}
$('p-sound').addEventListener('change', () => { prefs.sound = $('p-sound').checked; savePrefs(); if (prefs.sound) chime('up'); });
$('p-start').addEventListener('click', () => { closeSettings(); startPomodoro(sdraft); });

// 캐릭터
function renderCharacter() {
  const custom = VARIANT === 'custom';
  show($('img-block'), custom);
  show($('costume-block'), pet === sheep);
  if (custom) {
    $('img-slots').replaceChildren(...IMAGE_STATES.map(([key, label]) => {
      const b = document.createElement('button');
      b.className = `slot${images[key] ? ' filled' : ''}`;
      if (images[key]) b.style.backgroundImage = `url(${images[key]})`;
      b.innerHTML = `<i class="plus">＋</i><span>${label}</span>`;
      b.title = images[key] ? `${label} 바꾸기` : `${label} 넣기`;
      b.addEventListener('click', () => pickFor(key, b));
      return b;
    }));
    show($('img-reset'), !!images.base);
  }
  segSelect('c-size', settings.size || 'small', (v) => { settings.size = v; bridge.setSize(v); appliedSize = null; applySize(v); renderCharacter(); });
  $('c-costume').replaceChildren(...COSTUME_LIST.map((c) => {
    const b = document.createElement('button');
    b.textContent = c.label;
    b.dataset.v = c.key;
    return b;
  }));
  segSelect('c-costume', settings.costume || 'hoodie', (v) => { settings.costume = v; sheep.setCostume(v); bridge.setCostume(v); renderCharacter(); });
  $('c-name').value = userName || '';
}
async function pickFor(key, slot) {
  $('img-error').textContent = '';
  if (key !== 'base' && !images.base) { $('img-error').textContent = '기본 그림을 먼저 넣어 줘!'; return; }
  const r = await bridge.pickImage();
  bridge.focus();
  if (!r) return;
  if (r.error) { $('img-error').textContent = r.error; return; }
  slot.classList.add('busy');
  try {
    const png = await prepareImage(r.dataUrl);
    await bridge.saveImage(key, png);
    images = { ...images, [key]: png };
    await useCharacter();
    renderCharacter();
    if (key === 'base') react('happy', 3, '짜잔! 새 모습 어때? 🐾');
  } catch (err) {
    $('img-error').textContent = err.message || '그림을 처리하지 못했어요';
  } finally {
    slot.classList.remove('busy');
  }
}
$('img-reset').addEventListener('click', async () => {
  await bridge.clearImage('all');
  images = {};
  await useCharacter();
  renderCharacter();
});
$('c-name-save').addEventListener('click', () => {
  const v = $('c-name').value.trim();
  userName = v;
  store.set('name', v);
  store.set('asked', true);
  closeSettings();
  if (v) react('happy', 3, `${S.nameCall(v)}! 앞으로 이렇게 부를게 😊`);
});

// 소리
const EVERY_LABEL = (m) => (m === 0 ? '안 함' : m < 60 ? `${m}분마다` : `${m / 60}시간마다`);
function renderSound() {
  $('snd-on').checked = prefs.snd.on;
  $('snd-vol').value = prefs.snd.vol;
  $('snd-quiet').checked = prefs.snd.quiet;
  $('snd-focus').checked = prefs.snd.focus;
  const list = $('snd-list');
  if (!prefs.sounds.length) {
    const empty = document.createElement('div');
    empty.className = 'ask-sub';
    empty.textContent = '아직 넣은 소리가 없어요. 아이폰 음성 메모(m4a)나 mp3, wav 파일을 넣어 보세요.';
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(...prefs.sounds.map((x) => {
    const card = document.createElement('div');
    card.className = `snd${x.enabled ? '' : ' off'}`;
    const head = document.createElement('div');
    head.className = 'snd-head';
    const play = document.createElement('button');
    play.className = 'round-btn';
    play.textContent = '▶';
    play.setAttribute('aria-label', `${x.name} 미리 듣기`);
    play.addEventListener('click', async () => {
      if (play.classList.contains('playing')) { stopSound(); return; }
      const a = await playSound(x, true, true);
      if (a) { play.classList.add('playing'); play.textContent = '■'; }
    });
    const nm = document.createElement('span');
    nm.className = 'nm';
    nm.textContent = x.name;
    nm.title = x.name;
    const on = document.createElement('button');
    on.className = `mini-switch${x.enabled ? ' on' : ''}`;
    on.textContent = x.enabled ? '켜짐' : '꺼짐';
    on.addEventListener('click', () => { x.enabled = !x.enabled; savePrefs(); renderSound(); });
    const del = document.createElement('button');
    del.className = 'x icon-btn';
    del.textContent = '×';
    del.setAttribute('aria-label', `${x.name} 지우기`);
    del.addEventListener('click', async () => {
      if (!confirmDelete(del)) return;
      await bridge.deleteSound(x.id, x.ext);
      prefs.sounds = prefs.sounds.filter((y) => y.id !== x.id);
      for (const k of Object.keys(prefs.lineSounds)) if (prefs.lineSounds[k] === x.id) delete prefs.lineSounds[k];
      soundUrls.delete(x.id);
      savePrefs(); renderSound();
    });
    head.append(play, nm, on, del);

    const chips = document.createElement('div');
    chips.className = 'chips';
    for (const [k, label] of SD.EVENTS) {
      const c = document.createElement('button');
      c.textContent = label;
      c.classList.toggle('on', x.on.includes(k));
      c.addEventListener('click', () => {
        x.on = x.on.includes(k) ? x.on.filter((y) => y !== k) : [...x.on, k];
        c.classList.toggle('on', x.on.includes(k));
        savePrefs();
      });
      chips.append(c);
    }

    const row2 = document.createElement('div');
    row2.className = 'snd-row2';
    const ev = document.createElement('select');
    ev.title = '정해진 간격마다 틀기';
    ev.append(...SD.EVERY.map((m) => new Option(`⏰ ${EVERY_LABEL(m)}`, m)));
    ev.value = x.every;
    ev.addEventListener('change', () => { x.every = Number(ev.value); soundLastAt[x.id] = Date.now(); savePrefs(); });
    const vol = document.createElement('input');
    vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.05; vol.value = x.vol;
    vol.title = '이 소리 크기';
    vol.addEventListener('change', () => { x.vol = Number(vol.value); savePrefs(); });
    row2.append(ev, document.createTextNode('🔈'), vol);
    card.append(head, chips, row2);
    return card;
  }));
}
// 지우기 단추는 한 번 더 눌러야 지운다 (실수 방지)
function confirmDelete(btn) {
  if (btn.dataset.armed) return true;
  btn.dataset.armed = '1';
  btn.textContent = '지울까?';
  btn.classList.add('armed');
  setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = '×'; btn.classList.remove('armed'); } }, 2500);
  return false;
}
$('snd-on').addEventListener('change', () => { prefs.snd.on = $('snd-on').checked; if (!prefs.snd.on) stopSound(); savePrefs(); });
$('snd-vol').addEventListener('input', () => { prefs.snd.vol = Number($('snd-vol').value); if (nowPlaying) nowPlaying.volume = prefs.snd.vol; savePrefs(); });
$('snd-quiet').addEventListener('change', () => { prefs.snd.quiet = $('snd-quiet').checked; savePrefs(); });
$('snd-focus').addEventListener('change', () => { prefs.snd.focus = $('snd-focus').checked; savePrefs(); });
$('snd-add').addEventListener('click', async () => {
  $('snd-error').textContent = '';
  const got = await bridge.pickSounds();
  bridge.focus();
  const bad = got.filter((g) => g.error);
  const good = got.filter((g) => !g.error).map((g) => SD.normalizeSound({ ...g, on: prefs.sounds.length ? [] : ['happy'] }));
  prefs.sounds = [...prefs.sounds, ...good].slice(0, 30);
  savePrefs();
  if (bad.length) $('snd-error').textContent = bad.map((b) => `${b.name}: ${b.error}`).join(' / ');
  renderSound();
});

// 위치 기억하기
let lastSavedX = null;
setInterval(() => {
  if (Math.round(pos.x) !== lastSavedX) { lastSavedX = Math.round(pos.x); store.set('posX', lastSavedX); }
}, 5000);
{
  const savedX = store.get('posX', null);
  if (window.pet && typeof savedX === 'number') {
    pos.x = Math.min(Math.max(savedX, workArea.x), workArea.x + workArea.width - size.w);
    bridge.moveTo(Math.round(pos.x), Math.round(pos.y));
  }
}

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
    else if (nowMs >= nextBubbleAt && !['sleep', 'study'].includes(state.action) && settings.bubbles && !timer.mode && !PF.inQuietHours(now(), prefs.quiet)) {
      speak(state.action);
      nextBubbleAt = nowMs + PF.bubbleDelayMs(prefs.freq, Math.random);
    }
  }
  pet.setPose(drag.active && drag.moved ? 'walk' : (hover.until > nowMs && state.action === 'idle' ? 'idle' : state.action), state.t);
  stage.render();
  if (nowMs - lastRect > 200) { updateCharRect(); lastRect = nowMs; }
}
sheep.setCostume(query.get('costume') || settings.costume);
if (query.get('img')) images = { base: query.get('img') };
// 1.2.2: 예전에 넣은 그림의 몸통 속이 비어 보이던 문제 — 한 번 고쳐서 다시 저장
if (VARIANT === 'custom' && !store.get('imgFix1', false) && Object.keys(images).length) {
  for (const k of Object.keys(images)) {
    try { images[k] = await repairImage(images[k]); await bridge.saveImage(k, images[k]); } catch { /* 그대로 둔다 */ }
  }
  store.set('imgFix1', true);
}
await useCharacter();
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
if (query.get('settings')) openSettings(query.get('settings'));
if (query.get('pomoRun')) { startPomodoro({ rounds: 4, focusMin: 25, breakMin: 5 }); if (query.get('pomoRun') === 'break') timer.clock.startedAt -= 26 * 60e3; }
window.__ready = true;
