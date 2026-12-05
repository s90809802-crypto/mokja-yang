// 앱 화면(투명 창) 미리보기 스크린샷: node scripts/shot-app.mjs out.png "query"
import { chromium } from '/home/claude/tools/node_modules/playwright-core/index.mjs';
import path from 'node:path';
const root = path.resolve(new URL('..', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 340, height: 520 }, deviceScaleFactor: 2 });
page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
page.on('pageerror', (e) => console.error('pageerror:', e.message));
await page.goto(`file://${root}/src/renderer/index.html?${process.argv[3] || ''}`);
await page.waitForFunction('window.__ready === true', null, { timeout: 30000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: process.argv[2], omitBackground: true });
await browser.close();
