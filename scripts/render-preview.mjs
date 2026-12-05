// 각 포즈를 PNG로 렌더 (headless Chrome)
// usage: node scripts/render-preview.mjs <outDir> [bg=#hex]
import { chromium } from '/home/claude/tools/node_modules/playwright-core/index.mjs';
import path from 'node:path';
import fs from 'node:fs';

const out = process.argv[2] || 'out';
fs.mkdirSync(out, { recursive: true });
const root = path.resolve(new URL('..', import.meta.url).pathname);
const shots = [
  ['idle', 0, 0.3], ['walk', 1, 0.15], ['encourage', 0, 0.2],
  ['ipad', 0, 0.5], ['study', 0, 1.2], ['phone', 0, 0.12], ['sleep', 0, 0.4],
  ['happy', 0, 0.1], ['celebrate', 0, 0.25], ['idle', 0, 0.3, '&hat=1&scarf=1'], ['idle', 0, 0.3, '&tag=1'],
];
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'],
});
const page = await browser.newPage({ viewport: { width: 360, height: 420 } });
page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
page.on('pageerror', (e) => console.error('pageerror:', e.message));
let n = 0;
for (const [pose, face, t, extra = ''] of shots) {
  const url = `file://${root}/src/renderer/preview.html?pose=${pose}&face=${face}&t=${t}${extra}`;
  await page.goto(url);
  await page.waitForFunction('window.__ready === true', null, { timeout: 30000 });
  await page.screenshot({ path: path.join(out, `${String(n++).padStart(2, '0')}-${pose}.png`), omitBackground: true });
  console.log('ok', pose);
}
await browser.close();
