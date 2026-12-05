const test = require('node:test');
const assert = require('node:assert');
const { hasTransparency, removeBackground, alphaBounds, dilateAlpha } = require('../src/shared/imagecore.js');

// 10x10 흰 배경 + 가운데 4x4 검은 사각형 + 그 안 2x2 흰 구멍
function sample() {
  const w = 10, h = 10, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const inSq = x >= 3 && x <= 6 && y >= 3 && y <= 6;
    const hole = x >= 4 && x <= 5 && y >= 4 && y <= 5;
    const v = inSq && !hole ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  return { d, w, h };
}
const alphaAt = (d, w, x, y) => d[(y * w + x) * 4 + 3];

test('hasTransparency', () => {
  const { d } = sample();
  assert.strictEqual(hasTransparency(d), false);
  d[3] = 0;
  assert.strictEqual(hasTransparency(d), true);
});

test('removeBackground clears outer background but keeps enclosed white', () => {
  const { d, w, h } = sample();
  const out = removeBackground(d, w, h);
  assert.strictEqual(alphaAt(out, w, 0, 0), 0);
  assert.strictEqual(alphaAt(out, w, 9, 5), 0);
  assert.strictEqual(alphaAt(out, w, 3, 3), 255); // 검은 테두리
  assert.strictEqual(alphaAt(out, w, 4, 4), 255); // 안쪽 흰 구멍은 그대로
});

test('removeBackground tolerates slightly off-white paper', () => {
  const { d, w, h } = sample();
  for (let i = 0; i < d.length; i += 4) if (d[i] === 255) { d[i] = 240; d[i + 1] = 236; d[i + 2] = 228; }
  const out = removeBackground(d, w, h);
  assert.strictEqual(alphaAt(out, w, 1, 1), 0);
});

test('alphaBounds finds opaque box', () => {
  const { d, w, h } = sample();
  const out = removeBackground(d, w, h);
  assert.deepStrictEqual(alphaBounds(out, w, h), { x: 3, y: 3, w: 4, h: 4 });
  assert.strictEqual(alphaBounds(new Uint8ClampedArray(16), 2, 2), null);
});

test('dilateAlpha grows mask by radius', () => {
  const { d, w, h } = sample();
  const out = removeBackground(d, w, h);
  const m = dilateAlpha(out, w, h, 2);
  assert.strictEqual(m[3 * w + 1], 1);
  assert.strictEqual(m[3 * w + 0], 0);
  assert.strictEqual(m[0], 0);
});
