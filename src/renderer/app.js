// 목자 양 — 렌더러: 3D 렌더, 행동 루프, 말풍선, D-day 카드, 클릭/드래그
import * as THREE from 'three';
import { createSheep } from './sheep.js';
import { createStage } from './stage.js';

const S = window.Schedule;
const $ = (id) => document.getElementById(id);

// 브라우저에서 미리보기할 때 쓰는 가짜 브리지
async function fallbackBridge() {
  const content = await (await fetch('../../content.json')).json();
  const workArea = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };
  return {
    init: async () => ({ settings: { visible: true, bubbles: true }, workArea, size: { w: 340, h: 520 }, content, position: { x: 0, y: 0 } }),
    moveTo() {}, setClickThrough() {}, hide() {}, onState() {}, onContent() {}, onUpdate() {}, openDownload() {},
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

// ---------- 3D ----------
const CANVAS_W = 340, CANVAS_H = 300;
const canvas = $('stage');
const stage = createStage(canvas, CANVAS_W, CANVAS_H, Math.min(2, window.devicePixelRatio || 1), {
  target: 1.55, lift: 1.4, distance: 8.6,
});
const sheep = createSheep();
stage.scene.add(sheep.root);

// 캐릭터 크기 (트레이 메뉴에서 작게/보통/크게)
const SIZE_SCALE = { small: 0.62, medium: 0.8, large: 1 };
let appliedSize = null;
function applySize(size) {
  const key = SIZE_SCALE[size] ? size : 'small';
  if (key === appliedSize) return;
  appliedSize = key;
  sheep.root.scale.setScalar(SIZE_SCALE[key]);
  // 서 있을 때 머리 꼭대기에 맞춰 말풍선·카드 높이를 정한다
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

bridge.onContent((c) => {
  content = c;
  if (!$('card').classList.contains('hidden')) fillCard();
});

function announceUpdate(u) {
  const isNew = !update;
  update = u;
  $('card-update').textContent = `새 버전 받기 (v${u.version})`;
  $('card-update').classList.remove('gone');
  if (isNew) setTimeout(() => showBubble(`새 버전(v${u.version})이 나왔어! 나를 눌러서 받아 줘 🐑`, 10000), 3000);
}
bridge.onUpdate(announceUpdate);

bridge.onState((s) => {
  const wasFloor = pos.y === homeY;
  settings = s.settings;
  applySize(settings.size);
  workArea = s.workArea;
  homeY = floorY();
  if (wasFloor || pos.y > homeY) pos.y = homeY;
  pos.x = Math.min(Math.max(pos.x, workArea.x), workArea.x + workArea.width - size.w);
  bridge.moveTo(pos.x, pos.y);
  if (!settings.bubbles) hideBubble();
});

// ---------- 말풍선 ----------
const usedKey = () => {
  const d = now();
  return `used-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
function loadUsed() {
  try { return new Set(JSON.parse(localStorage.getItem(usedKey()) || '[]')); } catch { return new Set(); }
}
function saveUsed(set) {
  try { localStorage.setItem(usedKey(), JSON.stringify([...set])); } catch { /* 무시 */ }
}

let bubbleTimer = null;
function showBubble(text, ms = 6000) {
  if (!settings.bubbles) return;
  if (!$('card').classList.contains('hidden')) return;
  $('bubble-text').textContent = text;
  $('bubble').classList.remove('hidden');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(hideBubble, ms);
}
function hideBubble() { $('bubble').classList.add('hidden'); }

function lineFor(action) {
  const d = now();
  const used = loadUsed();
  const a = action === 'walk' ? 'encourage' : action;
  const line = S.pickLine(S.getPhase(d, content), a, content, used, d, Math.random);
  saveUsed(used);
  return line;
}

let nextBubbleAt = performance.now() + 8000; // 처음 켰을 때 8초 뒤 인사

// ---------- 행동 ----------
const state = { action: 'idle', until: 0, targetX: 0, t: 0, startedAt: 0 };
const rand = (a, b) => a + Math.random() * (b - a);

function startAction(action, seconds) {
  state.action = action;
  state.until = performance.now() + seconds * 1000;
  state.startedAt = performance.now();
  sheep.setFacing(0);
  $('zzz').classList.toggle('hidden', action !== 'sleep');
  if (performance.now() >= nextBubbleAt && action !== 'walk') {
    showBubble(lineFor(action));
    nextBubbleAt = performance.now() + S.nextBubbleDelayMs(Math.random);
  }
}

function chooseNext() {
  const d = now();
  const phase = S.getPhase(d, content);
  const forced = query.get('pose');
  if (forced) return startAction(forced, 3600);
  const action = S.pickAction(phase, d.getHours(), Math.random);
  if (action === 'sleep') return startAction('sleep', 60);
  if (state.action !== 'walk' && Math.random() < 0.65) {
    const minX = workArea.x, maxX = workArea.x + workArea.width - size.w;
    let target = pos.x + rand(150, 520) * (Math.random() < 0.5 ? -1 : 1);
    if (target < minX || target > maxX) target = pos.x - (target - pos.x);
    state.targetX = Math.min(Math.max(target, minX), maxX);
    return startAction('walk', 60);
  }
  const dur = action === 'study' ? rand(14, 24) : rand(7, 12);
  startAction(action, dur);
}

const WALK_SPEED = 55; // px/s
function updateWalk(dt) {
  const dx = state.targetX - pos.x;
  if (Math.abs(dx) < 2) { state.until = 0; return; }
  const step = Math.sign(dx) * Math.min(Math.abs(dx), WALK_SPEED * dt);
  pos.x += step;
  sheep.setFacing(Math.sign(dx));
  bridge.moveTo(Math.round(pos.x), Math.round(pos.y));
}

// ---------- D-day 카드 ----------
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
function fmtDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${m}월 ${d}일(${WEEK[dt.getDay()]})`;
}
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
  $('card-note').textContent = phase === 'exam'
    ? `시험 기간 화이팅! (${fmtDay(content.examWeek.end)}까지)` : '';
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
    cardTimer = setTimeout(() => toggleCard(false), 15000);
  } else {
    card.classList.add('hidden');
  }
}
$('card-close').addEventListener('click', () => toggleCard(false));
$('card-hide').addEventListener('click', () => { toggleCard(false); bridge.hide(); });
$('card-update').addEventListener('click', () => { toggleCard(false); bridge.openDownload(); });
if (init.update) { update = null; announceUpdate(init.update); }
if (query.get('update')) { update = null; announceUpdate({ version: query.get('update') }); }

// ---------- 클릭 통과 / 클릭 / 드래그 ----------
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
const inRect = (x, y, r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
function overInteractive(x, y) {
  if (inRect(x, y, charRect)) return true;
  const card = $('card');
  if (!card.classList.contains('hidden') && inRect(x, y, card.getBoundingClientRect())) return true;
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
      pos.x = drag.px + dx;
      pos.y = Math.min(drag.py + dy, homeY);
      pos.x = Math.min(Math.max(pos.x, workArea.x), workArea.x + workArea.width - size.w);
      pos.y = Math.max(pos.y, workArea.y);
      bridge.moveTo(Math.round(pos.x), Math.round(pos.y));
    }
    return;
  }
  setIgnore(!overInteractive(e.clientX, e.clientY));
});
window.addEventListener('mouseleave', () => { if (!drag.active) setIgnore(true); });
window.addEventListener('mousedown', (e) => {
  if (!inRect(e.clientX, e.clientY, charRect)) return;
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
function frame(nowMs) {
  requestAnimationFrame(frame);
  if (!settings.visible) { last = nowMs; return; }
  if (nowMs - lastRender < 1000 / 30) return;
  const dt = Math.min(0.25, (nowMs - last) / 1000);
  last = nowMs;
  lastRender = nowMs;
  state.t += dt;

  if (!drag.active) {
    if (nowMs >= state.until) chooseNext();
    if (state.action === 'walk') updateWalk(dt);
    else if (nowMs >= nextBubbleAt && state.action !== 'sleep' && settings.bubbles) {
      showBubble(lineFor(state.action));
      nextBubbleAt = nowMs + S.nextBubbleDelayMs(Math.random);
    }
  }
  sheep.setPose(drag.active && drag.moved ? 'walk' : state.action, state.t);
  stage.render();
  if (nowMs - lastRect > 200) { updateCharRect(); lastRect = nowMs; }
}
applySize(query.get('size') || settings.size);
requestAnimationFrame(frame);

if (query.get('card')) toggleCard(true);
if (query.get('bubble')) { nextBubbleAt = Infinity; showBubble(query.get('bubble'), 1e9); }
window.__ready = true;
