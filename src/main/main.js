// 목자 양 — Electron 메인 프로세스
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, net, shell } = require('electron');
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
let settings = { visible: true, bubbles: true, autoLaunch: true, firstRun: true, size: 'small' };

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
  if (!win) return;
  win.webContents.send('pet:state', { settings, workArea: workArea(), size: { w: WIN_W, h: WIN_H } });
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
    if (settings.visible) win.showInactive();
    sendState();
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
    {
      label: settings.visible ? '목자 양 숨기기' : '목자 양 보이기',
      click: () => setVisible(!settings.visible),
    },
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
  tray.setToolTip(`목자 양 · ${ddayLabel()}`);
}

function setVisible(v) {
  settings.visible = v;
  saveSettings();
  if (win) {
    if (v) win.showInactive(); else win.hide();
  }
  sendState();
  refreshTray();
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
  return { settings, workArea: workArea(), size: { w: WIN_W, h: WIN_H }, content, update, position: { x, y } };
});

ipcMain.on('pet:hide', () => setVisible(false));
ipcMain.on('pet:open-download', () => openDownloadPage());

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
    setTimeout(checkForUpdate, 20 * 1000);
    setInterval(checkForUpdate, UPDATE_EVERY_MS);
    screen.on('display-metrics-changed', sendState);
    screen.on('display-added', sendState);
    screen.on('display-removed', sendState);
  });
  app.on('window-all-closed', (e) => e.preventDefault());
}
