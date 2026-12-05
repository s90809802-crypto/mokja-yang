const test = require('node:test');
const assert = require('node:assert');
const content = require('../content.json');
const {
  nameCall, addressLine, qtStreak, outfitFor, upcomingEvents, verseFor, activeNotice, dayKey,
} = require('../src/shared/schedule.js');

const d = (s) => new Date(s);

test('nameCall picks 아/야 by final consonant', () => {
  assert.strictEqual(nameCall('서윤'), '서윤아');
  assert.strictEqual(nameCall('희재'), '희재야');
  assert.strictEqual(nameCall('사라'), '사라야');
  assert.strictEqual(nameCall('승주'), '승주야');
  assert.strictEqual(nameCall('Tom'), 'Tom,');
  assert.strictEqual(nameCall(''), '');
  assert.strictEqual(nameCall('  예나  '), '예나야');
});

test('addressLine prefixes the name only sometimes and never twice', () => {
  assert.strictEqual(addressLine('오늘 QT는 했니?', '서윤', () => 0.1), '서윤아, 오늘 QT는 했니?');
  assert.strictEqual(addressLine('오늘 QT는 했니?', '서윤', () => 0.9), '오늘 QT는 했니?');
  assert.strictEqual(addressLine('오늘 QT는 했니?', '', () => 0.1), '오늘 QT는 했니?');
  assert.strictEqual(addressLine('{call} 잘 자!', '서윤', () => 0.9), '서윤아 잘 자!');
  assert.strictEqual(addressLine('{call} 잘 자!', '', () => 0.9), '잘 자!');
});

test('qtStreak counts consecutive days ending today or yesterday', () => {
  const days = new Set(['2026-12-03', '2026-12-04', '2026-12-05']);
  assert.strictEqual(qtStreak(days, d('2026-12-05T20:00')), 3);
  assert.strictEqual(qtStreak(days, d('2026-12-06T09:00')), 3);
  assert.strictEqual(qtStreak(days, d('2026-12-07T09:00')), 0);
  assert.strictEqual(qtStreak(new Set(), d('2026-12-05T09:00')), 0);
  assert.strictEqual(qtStreak(new Set(['2026-12-30', '2026-12-31', '2027-01-01']), d('2027-01-01T09:00')), 3);
});

test('dayKey is local date', () => {
  assert.strictEqual(dayKey(d('2026-12-05T23:59')), '2026-12-05');
});

test('outfitFor: christmas week and retreat', () => {
  assert.deepStrictEqual(outfitFor(d('2026-12-19T12:00'), content), { hat: false, scarf: false, nametag: false });
  assert.deepStrictEqual(outfitFor(d('2026-12-20T12:00'), content), { hat: true, scarf: true, nametag: false });
  assert.deepStrictEqual(outfitFor(d('2026-12-26T12:00'), content), { hat: true, scarf: true, nametag: false });
  assert.deepStrictEqual(outfitFor(d('2026-12-29T12:00'), content), { hat: false, scarf: false, nametag: true });
});

test('upcomingEvents lists future events sorted, max 3, with days', () => {
  const c = { ...content, events: [
    { name: '기도회', date: '2026-12-10' }, { name: '지난 모임', date: '2026-12-01' },
    { name: '순모임', date: '2026-12-08' }, { name: 'A', date: '2027-01-05' }, { name: 'B', date: '2027-01-09' },
  ] };
  const list = upcomingEvents(d('2026-12-05T12:00'), c);
  assert.deepStrictEqual(list.map((e) => e.name), ['순모임', '기도회', 'A']);
  assert.strictEqual(list[0].days, 3);
  assert.deepStrictEqual(upcomingEvents(d('2026-12-05T12:00'), { ...content, events: undefined }), []);
  assert.deepStrictEqual(upcomingEvents(d('2026-12-05T12:00'), { ...content, events: [{ name: 'x' }] }), []);
});

test('verseFor rotates daily and is stable within a day', () => {
  const a = verseFor(d('2026-12-05T08:00'), content);
  const b = verseFor(d('2026-12-05T22:00'), content);
  const c = verseFor(d('2026-12-06T08:00'), content);
  assert.deepStrictEqual(a, b);
  assert.notDeepStrictEqual(a, c);
  assert.ok(a.ref && a.text);
  assert.strictEqual(verseFor(d('2026-12-05T08:00'), { ...content, verses: [] }), null);
});

test('activeNotice respects until date and empty text', () => {
  const c = { ...content, notice: { text: '목요일 7시 순모임!', until: '2026-12-10' } };
  assert.strictEqual(activeNotice(d('2026-12-10T23:00'), c), '목요일 7시 순모임!');
  assert.strictEqual(activeNotice(d('2026-12-11T00:01'), c), null);
  assert.strictEqual(activeNotice(d('2026-12-05T00:01'), { ...content, notice: { text: '  ' } }), null);
  assert.strictEqual(activeNotice(d('2026-12-05T00:01'), { ...content, notice: { text: '공지' } }), '공지');
});
