const test = require('node:test');
const assert = require('node:assert');
const content = require('../content.json');
const { bubbleDelayMs, mainEvent, allEvents, pickCustomLine, validDday } = require('../src/shared/prefs.js');

const d = (s) => new Date(s);

test('bubbleDelayMs follows frequency', () => {
  assert.strictEqual(bubbleDelayMs('often', () => 0), 5 * 60e3);
  assert.ok(bubbleDelayMs('often', () => 0.999) <= 8 * 60e3);
  assert.strictEqual(bubbleDelayMs('normal', () => 0), 15 * 60e3);
  assert.strictEqual(bubbleDelayMs('rare', () => 0), 40 * 60e3);
  assert.strictEqual(bubbleDelayMs('weird', () => 0), 15 * 60e3);
});

test('validDday checks name and ISO date', () => {
  assert.strictEqual(validDday({ name: '기말고사', date: '2026-12-11' }), true);
  assert.strictEqual(validDday({ name: '  ', date: '2026-12-11' }), false);
  assert.strictEqual(validDday({ name: 'x', date: '12/11' }), false);
});

test('allEvents merges content events and mine, upcoming first, without duplicates', () => {
  const c = { ...content, events: [{ name: '순모임', date: '2026-12-10' }] };
  const mine = [{ id: 'a', name: '기말고사', date: '2026-12-09' }, { id: 'b', name: '지난 일', date: '2026-12-01' }];
  const list = allEvents(d('2026-12-05T12:00'), c, mine);
  assert.deepStrictEqual(list.map((e) => e.name), ['기말고사', '순모임']);
  assert.strictEqual(list[0].mine, true);
});

test('mainEvent defaults to content event, or a chosen D-day of mine', () => {
  const mine = [{ id: 'a', name: '단기선교', date: '2027-01-10' }];
  assert.strictEqual(mainEvent(content, mine, null).name, content.event.name);
  const m = mainEvent(content, mine, 'a');
  assert.strictEqual(m.name, '단기선교');
  assert.strictEqual(m.start, '2027-01-10');
  assert.strictEqual(m.end, '2027-01-10');
  assert.strictEqual(mainEvent(content, mine, 'gone').name, content.event.name);
});

test('pickCustomLine uses my lines sometimes', () => {
  assert.strictEqual(pickCustomLine(['힘내!'], () => 0.1), '힘내!');
  assert.strictEqual(pickCustomLine(['힘내!'], () => 0.9), null);
  assert.strictEqual(pickCustomLine([], () => 0), null);
  assert.strictEqual(pickCustomLine(['  '], () => 0), null);
});

test('inQuietHours handles same-day and overnight ranges', () => {
  const { inQuietHours } = require('../src/shared/prefs.js');
  const at = (h, m = 0) => new Date(2026, 11, 7, h, m);
  assert.strictEqual(inQuietHours(at(10), { on: true, from: 9, to: 18 }), true);
  assert.strictEqual(inQuietHours(at(18), { on: true, from: 9, to: 18 }), false);
  assert.strictEqual(inQuietHours(at(23, 30), { on: true, from: 23, to: 7 }), true);
  assert.strictEqual(inQuietHours(at(6, 59), { on: true, from: 23, to: 7 }), true);
  assert.strictEqual(inQuietHours(at(12), { on: true, from: 23, to: 7 }), false);
  assert.strictEqual(inQuietHours(at(10), { on: false, from: 9, to: 18 }), false);
});
