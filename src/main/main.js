// 양순장 — Electron 메인 프로세스
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, net, shell, powerMonitor, globalShortcut } = require('electron');
const { execFile } = require('node:child_process');
const { dialog } = require('electron');
const pkg = require('../../package.json');
const CUSTOM = pkg.petVariant === 'custom'; // 우성님 전용 그림펫
let customLook = false; // 지금 내 그림 캐릭터인지 (화면에서 알려 줌)
const path = require('node:path');
const fs = require('node:fs');
const { clampToWorkArea } = require('./geometry.js');
const Schedule = require('../shared/schedule.js');
const { isNewerVersion, validateContent } = require('../shared/remote.js');
const bundledContent = require('../../content.json');

// 멘트·날짜는 GitHub의 content.json을 읽어 와서, 다시 설치하지 않아도 바뀌게 한다
const REPO = 's90809802-crypto/mokja-yang';
const CONTENT_URL = `https://raw.githubusercontent.com/${REPO}/main/content.json`;
const RELEASES_API = `https://api.github.com/repos/${REPO}/releases/latest`;
const DOWNLOAD_PAGE = `https://github.com/${REPO}/releases/latest`;
const CONTENT_EVERY_MS = 3 * 60 * 60 * 1000;
const UPDATE_EVERY_MS = 6 * 60 * 60 * 1000;

let content = bundledContent;
let update = null; // { version }

const WIN_W = 340;
const WIN_H = 520;
const ROOT = path.join(__dirname, '..', '..');

// GPU가 막힌 컴퓨터에서도 소프트웨어 렌더링으로 캐릭터가 보이게
app.commandLine.appendSwitch('enable-unsafe-swiftshader');

let win = null;
let tray = null;
let settings = { visible: true, bubbles: true, autoLaunch: true, firstRun: true, size: 'small', hideInMeetings: true, costume: 'hoodie' };
const COSTUMES = [['hoodie', '남색 후드티'], ['puffer', '모카 경량 패딩'], ['quarterzip', '크림 쿼터집 니트'], ['granola', '그래놀라 코어'], ['gorp', '고프코어 바람막이'], ['check', '레드 체크 셔츠']];
function setCostume(key) {
  if (!COSTUMES.some(([k]) => k === key)) return;
  settings.costume = key;
  saveSettings();
  applyVisibility();
  refreshTray();
}
let inMeeting = false;
let snoozeUntil = 0;
const HIDE_KEY = 'CommandOrControl+Shift+Y';

const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');
const contentCachePath = () => path.join(app.getPath('userData'), 'content-cache.json');

function loadCachedContent() {
  try {
    const cached = JSON.parse(fs.readFileSync(contentCachePath(), 'utf8'));
    if (validateContent(cached)) content = cached;
  } catch { /* 캐시 없음 */ }
}

async function fetchJson(url) {
  const res = await net.fetch(url, { headers: { 'Cache-Control': 'no-cache', 'User-Agent': 'mokja-yang' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function refreshContent() {
  try {
    const fresh = await fetchJson(`${CONTENT_URL}?t=${Date.now()}`);
    if (!validateContent(fresh)) return;
    if (JSON.stringify(fresh) === JSON.stringify(content)) return;
    content = fresh;
    fs.mkdirSync(path.dirname(contentCachePath()), { recursive: true });
    fs.writeFileSync(contentCachePath(), JSON.stringify(fresh, null, 2));
    if (win) win.webContents.send('pet:content', content);
    refreshTray();
  } catch { /* 오프라인이면 지금 내용 유지 */ }
}

async function checkForUpdate() {
  try {
    const rel = await fetchJson(RELEASES_API);
    if (isNewerVersion(rel.tag_name, app.getVersion())) {
      const first = !update;
      update = { version: String(rel.tag_name).replace(/^v/i, '') };
      if (win) win.webContents.send('pet:update', update);
      if (first) refreshTray();
    }
  } catch { /* 오프라인 */ }
}

function openDownloadPage() {
  shell.openExternal(DOWNLOAD_PAGE);
}

function loadSettings() {
  try {
    settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsPath(), 'utf8')) };
  } catch { /* 첫 실행 */ }
}

function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
    fs.writeFileSync(settingsPath(), JSON.stringify(settings, null, 2));
  } catch (e) { console.error('settings save failed', e); }
}

function applyAutoLaunch() {
  if (!app.isPackaged) return; // 개발 중에는 로그인 항목을 건드리지 않음
  app.setLoginItemSettings({ openAtLogin: settings.autoLaunch, openAsHidden: true });
}

function workArea() {
  return screen.getPrimaryDisplay().workArea;
}

function sendState() {
  applyVisibility();
}

function createWindow() {
  const wa = workArea();
  win = new BrowserWindow({
    width: WIN_W,
    height: WIN_H,
    x: Math.round(wa.x + wa.width * 0.7),
    y: wa.y + wa.height - WIN_H,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#00000000',
    acceptFirstMouse: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  win.setAlwaysOnTop(true, 'floating');
  if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => {
    applyVisibility();
  });
  win.on('closed', () => { win = null; });
}

function trayIcon() {
  if (process.platform === 'darwin') {
    const img = nativeImage.createFromPath(path.join(ROOT, 'build', 'trayTemplate.png'));
    img.setTemplateImage(true);
    return img;
  }
  return nativeImage.createFromPath(path.join(ROOT, 'build', 'icon.png')).resize({ width: 16, height: 16 });
}

function ddayLabel() {
  const now = new Date();
  const phase = Schedule.getPhase(now, content);
  if (phase === 'retreat') return `${content.event.short} ${Schedule.retreatDay(now, content)}일째`;
  if (phase === 'after') return `${content.event.short} 끝! 은혜 간직하기`;
  return `${content.event.short}까지 D-${Schedule.daysUntil(now, content.event.start)}`;
}

function buildMenu() {
  return Menu.buildFromTemplate([
    { label: ddayLabel(), enabled: false },
    ...(update ? [{ label: `새 버전 받기 (v${update.version})`, click: openDownloadPage }] : []),
    { type: 'separator' },
    ...(CUSTOM ? [{ label: '내 그림으로 바꾸기…', click: () => openSettings('character') }] : []),
    { label: '설정…', click: () => openSettings('dday') },
    { type: 'separator' },
    {
      label: settings.visible ? '양순장 숨기기' : '양순장 보이기',
      accelerator: HIDE_KEY,
      click: () => setVisible(!settings.visible),
    },
    {
      label: Date.now() < snoozeUntil ? '잠깐 숨기는 중… (다시 보이기)' : '1시간 동안 숨기기',
      click: () => (Date.now() < snoozeUntil ? (snoozeUntil = 0, applyVisibility(), refreshTray()) : snooze(60)),
    },
    // 내 그림을 캐릭터로 쓰는 동안에는 옷 갈아입히기가 의미 없으니 숨긴다
    ...(customLook ? [] : [{
      label: '옷 갈아입히기',
      submenu: COSTUMES.map(([key, label]) => ({
        label, type: 'radio', checked: settings.costume === key, click: () => setCostume(key),
      })),
    }]),
    {
      label: '크기',
      submenu: [['small', '작게'], ['medium', '보통'], ['large', '크게']].map(([key, label]) => ({
        label, type: 'radio', checked: settings.size === key,
        click: () => { settings.size = key; saveSettings(); sendState(); refreshTray(); },
      })),
    },
    {
      label: '말풍선 보이기', type: 'checkbox', checked: settings.bubbles,
      click: (item) => { settings.bubbles = item.checked; saveSettings(); sendState(); refreshTray(); },
    },
    {
      label: '줌 회의 중엔 숨기기', type: 'checkbox', checked: settings.hideInMeetings,
      click: (item) => { settings.hideInMeetings = item.checked; saveSettings(); applyVisibility(); },
    },
    {
      label: '컴퓨터 켤 때 자동 실행', type: 'checkbox', checked: settings.autoLaunch,
      click: (item) => { settings.autoLaunch = item.checked; saveSettings(); applyAutoLaunch(); refreshTray(); },
    },
    { type: 'separator' },
    { label: '종료', role: 'quit' },
  ]);
}

function refreshTray() {
  if (!tray) return;
  tray.setContextMenu(buildMenu());
  tray.setToolTip(`${CUSTOM ? '그림펫' : '양순장'} · ${ddayLabel()}`);
}

// 실제로 화면에 보일지: 사용자가 숨기지 않았고, 회의 중이 아니고, 잠깐 숨기기 시간이 아닐 때
function shouldShow() {
  return settings.visible && !(settings.hideInMeetings && inMeeting) && Date.now() >= snoozeUntil;
}
function applyVisibility() {
  if (!win) return;
  const show = shouldShow();
  if (show && !win.isVisible()) win.showInactive();
  if (!show && win.isVisible()) win.hide();
  win.webContents.send('pet:state', { settings: { ...settings, visible: show }, workArea: workArea(), size: { w: WIN_W, h: WIN_H } });
}
function setVisible(v) {
  settings.visible = v;
  if (v) snoozeUntil = 0;
  saveSettings();
  applyVisibility();
  refreshTray();
}
function snooze(minutes) {
  snoozeUntil = Date.now() + minutes * 60e3;
  applyVisibility();
  setTimeout(() => { applyVisibility(); refreshTray(); }, minutes * 60e3 + 500);
  refreshTray();
}

// 줌 회의 중인지: 회의에 들어가면 생기는 CptHost 프로세스로 확인 (권한 필요 없음)
function checkMeeting() {
  const done = (running) => {
    if (running !== inMeeting) { inMeeting = running; applyVisibility(); }
  };
  if (process.platform === 'darwin') {
    execFile('/bin/ps', ['-axco', 'comm'], (err, out) => done(!err && /\bCptHost\b/.test(out)));
  } else if (process.platform === 'win32') {
    execFile('tasklist', ['/FI', 'IMAGENAME eq CptHost.exe', '/NH'], { windowsHide: true },
      (err, out) => done(!err && /CptHost\.exe/i.test(out)));
  }
}

// 5분 넘게 아무 입력이 없으면 자리 비움
// ---------- 내 그림 (그림펫 전용) ----------
const IMAGE_STATES = ['base', 'study', 'sleep', 'happy'];
const imageDir = () => path.join(app.getPath('userData'), 'images');
function loadImages() {
  const out = {};
  for (const k of IMAGE_STATES) {
    try { out[k] = `data:image/png;base64,${fs.readFileSync(path.join(imageDir(), `${k}.png`)).toString('base64')}`; } catch { /* 없음 */ }
  }
  return out;
}
ipcMain.handle('pet:pick-image', async () => {
  app.focus({ steal: true });
  const r = await dialog.showOpenDialog({
    title: '캐릭터로 쓸 그림 고르기',
    properties: ['openFile'],
    filters: [{ name: '그림', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'heic'] }],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const file = r.filePaths[0];
  const ext = path.extname(file).slice(1).toLowerCase().replace('jpg', 'jpeg');
  if (ext === 'heic') {
    const img = nativeImage.createFromPath(file);
    if (img.isEmpty()) return { error: '이 사진 형식은 열 수 없어요. PNG나 JPG로 바꿔서 넣어 주세요.' };
    return { dataUrl: img.toDataURL() };
  }
  const buf = fs.readFileSync(file);
  if (buf.length > 25 * 1024 * 1024) return { error: '그림이 너무 커요 (25MB 이하로 넣어 주세요).' };
  return { dataUrl: `data:image/${ext};base64,${buf.toString('base64')}` };
});
// ---------- 내 소리 파일 ----------
const soundDir = () => path.join(app.getPath('userData'), 'sounds');
const SOUND_EXTS = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'oga', 'webm', 'flac'];
const SOUND_MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', webm: 'audio/webm', flac: 'audio/flac' };
const safeId = (id) => typeof id === 'string' && /^s[0-9a-z]{4,30}$/.test(id);
ipcMain.handle('pet:pick-sounds', async () => {
  app.focus({ steal: true });
  const r = await dialog.showOpenDialog({
    title: '소리 파일 고르기 (여러 개 골라도 돼요)',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: '소리', extensions: SOUND_EXTS }],
  });
  if (r.canceled) return [];
  fs.mkdirSync(soundDir(), { recursive: true });
  const out = [];
  for (const file of r.filePaths.slice(0, 20)) {
    const ext = path.extname(file).slice(1).toLowerCase();
    const name = path.basename(file);
    if (!SOUND_EXTS.includes(ext)) { out.push({ name, error: '지원하지 않는 형식' }); continue; }
    const st = fs.statSync(file);
    if (st.size > 15 * 1024 * 1024) { out.push({ name, error: '15MB보다 커요' }); continue; }
    const id = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    fs.copyFileSync(file, path.join(soundDir(), `${id}.${ext}`));
    out.push({ id, name, ext });
  }
  return out;
});
ipcMain.handle('pet:load-sound', (_e, id, ext) => {
  if (!safeId(id) || !SOUND_EXTS.includes(ext)) return null;
  try {
    const buf = fs.readFileSync(path.join(soundDir(), `${id}.${ext}`));
    return `data:${SOUND_MIME[ext]};base64,${buf.toString('base64')}`;
  } catch { return null; }
});
ipcMain.handle('pet:delete-sound', (_e, id, ext) => {
  if (!safeId(id) || !SOUND_EXTS.includes(ext)) return false;
  try { fs.unlinkSync(path.join(soundDir(), `${id}.${ext}`)); } catch { /* 없음 */ }
  return true;
});
ipcMain.handle('pet:save-image', (_e, state, dataUrl) => {
  if (!IMAGE_STATES.includes(state) || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) return false;
  fs.mkdirSync(imageDir(), { recursive: true });
  fs.writeFileSync(path.join(imageDir(), `${state}.png`), Buffer.from(dataUrl.split(',')[1], 'base64'));
  return true;
});
ipcMain.handle('pet:clear-image', (_e, state) => {
  const list = state === 'all' ? IMAGE_STATES : [state];
  for (const k of list) { try { fs.unlinkSync(path.join(imageDir(), `${k}.png`)); } catch { /* 없음 */ } }
  return true;
});
function openSettings(tab) {
  if (!settings.visible) setVisible(true);
  if (win) win.webContents.send('pet:open-settings', tab);
}

let away = false;
function checkIdle() {
  const nowAway = powerMonitor.getSystemIdleTime() >= 300;
  if (nowAway !== away) {
    away = nowAway;
    if (win) win.webContents.send('pet:idle', away);
  }
}

function createTray() {
  tray = new Tray(trayIcon());
  refreshTray();
  if (process.platform !== 'darwin') tray.on('click', () => setVisible(!settings.visible));
  // 날짜가 바뀌면 D-day 라벨 갱신
  setInterval(refreshTray, 10 * 60 * 1000);
}

ipcMain.on('pet:move', (_e, x, y) => {
  if (!win) return;
  const p = clampToWorkArea(x, y, WIN_W, WIN_H, workArea());
  win.setPosition(p.x, p.y, false);
  if (process.env.PET_DEBUG) console.log('move', x, y, '->', win.getPosition().join(','));
});

ipcMain.on('pet:click-through', (_e, ignore) => {
  if (!win) return;
  win.setIgnoreMouseEvents(!!ignore, { forward: true });
});

ipcMain.handle('pet:init', () => {
  const [x, y] = win ? win.getPosition() : [0, 0];
  return { settings, workArea: workArea(), size: { w: WIN_W, h: WIN_H }, content, update, position: { x, y }, variant: CUSTOM ? 'custom' : 'sunjang', images: CUSTOM ? loadImages() : {} };
});

ipcMain.on('pet:hide', () => setVisible(false));
ipcMain.on('pet:open-download', () => openDownloadPage());
ipcMain.on('pet:set-costume', (_e, key) => setCostume(key));
ipcMain.on('pet:custom-look', (_e, on) => { customLook = !!on; refreshTray(); });
ipcMain.on('pet:set-bubbles', (_e, on) => { settings.bubbles = !!on; saveSettings(); applyVisibility(); refreshTray(); });
ipcMain.on('pet:set-size', (_e, size) => { if (['small', 'medium', 'large'].includes(size)) { settings.size = size; saveSettings(); applyVisibility(); refreshTray(); } });
ipcMain.on('pet:focus', () => { if (win) { win.setFocusable(true); win.focus(); } });

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => setVisible(true));
  app.whenReady().then(() => {
    if (process.platform === 'darwin' && app.dock) app.dock.hide();
    loadSettings();
    loadCachedContent();
    if (settings.firstRun) {
      settings.firstRun = false;
      saveSettings();
    }
    applyAutoLaunch();
    createWindow();
    createTray();
    refreshContent();
    setInterval(refreshContent, CONTENT_EVERY_MS);
    if (!CUSTOM) {
      setTimeout(checkForUpdate, 20 * 1000);
      setInterval(checkForUpdate, UPDATE_EVERY_MS);
    }
    setInterval(checkMeeting, 10 * 1000);
    setInterval(checkIdle, 10 * 1000);
    try { globalShortcut.register(HIDE_KEY, () => setVisible(!settings.visible)); } catch { /* 다른 앱이 사용 중 */ }
    screen.on('display-metrics-changed', sendState);
    screen.on('display-added', sendState);
    screen.on('display-removed', sendState);
  });
  app.on('window-all-closed', (e) => e.preventDefault());
  app.on('will-quit', () => globalShortcut.unregisterAll());
}
