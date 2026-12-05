const test = require('node:test');
const assert = require('node:assert');
const content = require('../content.json');
const {
  getPhase, daysUntil, retreatDay, pickAction, pickLine, nextBubbleDelayMs,
} = require('../src/shared/schedule.js');

const d = (s) => new Date(s); // local time strings

test('phase boundaries', () => {
  assert.strictEqual(getPhase(d('2026-12-05T09:00'), content), 'exam');
  assert.strictEqual(getPhase(d('2026-12-11T23:59'), content), 'exam');
  assert.strictEqual(getPhase(d('2026-12-12T00:00'), content), 'countdown');
  assert.strictEqual(getPhase(d('2026-12-27T23:59'), content), 'countdown');
  assert.strictEqual(getPhase(d('2026-12-28T00:00'), content), 'retreat');
  assert.strictEqual(getPhase(d('2026-12-31T23:59'), content), 'retreat');
  assert.strictEqual(getPhase(d('2027-01-01T00:00'), content), 'after');
  assert.strictEqual(getPhase(d('2026-12-01T12:00'), content), 'countdown');
});

test('daysUntil counts local calendar days', () => {
  assert.strictEqual(daysUntil(d('2026-12-05T16:00'), '2026-12-28'), 23);
  assert.strictEqual(daysUntil(d('2026-12-27T23:59'), '2026-12-28'), 1);
  assert.strictEqual(daysUntil(d('2026-12-28T00:01'), '2026-12-28'), 0);
});

test('retreatDay is 1-based', () => {
  assert.strictEqual(retreatDay(d('2026-12-28T10:00'), content), 1);
  assert.strictEqual(retreatDay(d('2026-12-31T10:00'), content), 4);
});

test('pickAction sleeps late at night', () => {
  for (const h of [0, 2, 5]) assert.strictEqual(pickAction('exam', h, () => 0.5), 'sleep');
  assert.notStrictEqual(pickAction('exam', 6, () => 0.5), 'sleep');
});

test('study only during exam phase', () => {
  for (const phase of ['countdown', 'retreat', 'after']) {
    for (let r = 0; r < 1; r += 0.01) {
      assert.notStrictEqual(pickAction(phase, 14, () => r), 'study');
    }
  }
  const seen = new Set();
  for (let r = 0; r < 1; r += 0.01) seen.add(pickAction('exam', 14, () => r));
  assert.ok(seen.has('study') && seen.has('encourage') && seen.has('phone') && seen.has('ipad'));
});

test('exam phase favors study about half the time', () => {
  let n = 0;
  for (let i = 0; i < 100; i++) if (pickAction('exam', 14, () => i / 100) === 'study') n++;
  assert.ok(n >= 45 && n <= 55, `study ${n}`);
});

test('pickLine fills placeholders and avoids repeats', () => {
  const used = new Set();
  const date = d('2026-12-15T12:00');
  const pool = new Set();
  for (let i = 0; i < 40; i++) {
    const line = pickLine('countdown', 'encourage', content, used, date, Math.random);
    assert.ok(!line.includes('{d}') && !line.includes('{n}'), line);
    pool.add(line);
  }
  assert.ok(pool.size > 5);
  const used2 = new Set();
  const a = pickLine('exam', 'phone', content, used2, d('2026-12-07T12:00'), () => 0);
  const b = pickLine('exam', 'phone', content, used2, d('2026-12-07T12:00'), () => 0);
  assert.notStrictEqual(a, b);
});

test('countdown line shows real number', () => {
  const used = new Set();
  let found = false;
  for (let i = 0; i < 30 && !found; i++) {
    const l = pickLine('countdown', 'encourage', content, used, d('2026-12-18T12:00'), Math.random);
    if (l.includes('10')) found = true;
  }
  assert.ok(found);
});

test('retreat lines show day number', () => {
  const l = pickLine('retreat', 'encourage', content, new Set(), d('2026-12-29T12:00'), () => 0);
  assert.ok(l.includes('2일째'), l);
});

test('bubble delay between 15 and 20 minutes', () => {
  assert.strictEqual(nextBubbleDelayMs(() => 0), 15 * 60e3);
  assert.strictEqual(nextBubbleDelayMs(() => 0.999999) <= 20 * 60e3, true);
});
