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

test('fillHoles: 선 안쪽 빈 곳을 채우고(틈이 조금 있어도), 바깥은 그대로 둔다', () => {
  const IC = require('../src/shared/imagecore.js');
  const w = 60, h = 60;
  const d = new Uint8ClampedArray(w * h * 4); // 전부 투명
  // 반지름 20 원 테두리(두께 2), 오른쪽에 3px 틈
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot(x - 30, y - 30);
    if (r >= 19 && r <= 21 && !(x > 45 && Math.abs(y - 30) <= 1)) {
      const i = (y * w + x) * 4; d[i] = 80; d[i + 1] = 50; d[i + 2] = 40; d[i + 3] = 255;
    }
  }
  const out = IC.fillHoles(d, w, h, 4);
  const at = (x, y) => out[(y * w + x) * 4 + 3];
  assert.equal(at(30, 30), 255, '가운데는 채워져야 함');
  assert.equal(out[(30 * w + 30) * 4], 255, '채운 곳은 흰색');
  assert.equal(at(2, 2), 0, '바깥 구석은 투명');
  assert.equal(at(55, 30), 0, '틈 바로 바깥도 투명');
  assert.equal(out[(30 * w + 10) * 4], 80, '선 색은 그대로');
});

test('배경 지우기로 같이 지워진 연한 색(연분홍 몸통)은 흰색이 아니라 원래 색으로 되살린다', () => {
  const IC = require('../src/shared/imagecore.js');
  const w = 60, h = 60;
  const src = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) { src[p * 4] = 255; src[p * 4 + 1] = 255; src[p * 4 + 2] = 255; src[p * 4 + 3] = 255; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot(x - 30, y - 30), i = (y * w + x) * 4;
    if (r < 19) { src[i] = 252; src[i + 1] = 226; src[i + 2] = 232; } // 연분홍 속
    else if (r <= 21 && !(x > 45 && Math.abs(y - 30) <= 1)) { src[i] = 80; src[i + 1] = 50; src[i + 2] = 40; } // 틈 있는 선
  }
  const removed = IC.removeBackground(src, w, h, 40);
  const out = IC.fillHoles(removed, w, h, 4, src);
  const c = (x, y) => Array.from(out.slice((y * w + x) * 4, (y * w + x) * 4 + 4));
  assert.deepEqual(c(30, 30), [252, 226, 232, 255], '연분홍 그대로');
  assert.equal(c(2, 2)[3], 0, '바깥 배경은 투명');
});
