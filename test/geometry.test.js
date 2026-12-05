const test = require('node:test');
const assert = require('node:assert');
const { clampToWorkArea, floorY } = require('../src/main/geometry.js');

const W = 320, H = 360;

test('keeps window inside bottom-taskbar work area', () => {
  const wa = { x: 0, y: 0, width: 1920, height: 1040 };
  assert.deepStrictEqual(clampToWorkArea(-50, 900, W, H, wa), { x: 0, y: 680 });
  assert.deepStrictEqual(clampToWorkArea(1900, 100, W, H, wa), { x: 1600, y: 100 });
});

test('top taskbar / mac menu bar offsets y', () => {
  const wa = { x: 0, y: 25, width: 1440, height: 875 };
  assert.deepStrictEqual(clampToWorkArea(10, 0, W, H, wa), { x: 10, y: 25 });
  assert.strictEqual(floorY(W, H, wa), 25 + 875 - H);
});

test('left taskbar offsets x', () => {
  const wa = { x: 60, y: 0, width: 1860, height: 1080 };
  assert.deepStrictEqual(clampToWorkArea(0, 720, W, H, wa), { x: 60, y: 720 });
});

test('rounds to integers', () => {
  const wa = { x: 0, y: 0, width: 1000, height: 800 };
  const r = clampToWorkArea(10.6, 20.2, W, H, wa);
  assert.deepStrictEqual(r, { x: 11, y: 20 });
});
