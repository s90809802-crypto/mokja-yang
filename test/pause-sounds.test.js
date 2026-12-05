const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/shared/pomodoro.js');
const SD = require('../src/shared/sounds.js');
const plan = { rounds: 2, focusMin: 25, breakMin: 5 };
const M = 60e3;

test('잠시 멈춤: 멈춘 동안은 시간이 줄지 않고, 다시 시작하면 이어서 간다', () => {
  let t = P.startTimer(0);
  assert.equal(P.timerState(plan, t, 10 * M).remainingMs, 15 * M);
  t = P.pauseTimer(t, 10 * M);
  assert.equal(P.timerState(plan, t, 40 * M).remainingMs, 15 * M, '멈춘 동안 그대로');
  assert.equal(P.timerState(plan, t, 40 * M).paused, true);
  t = P.resumeTimer(t, 40 * M);
  const s = P.timerState(plan, t, 45 * M);
  assert.equal(s.paused, false);
  assert.equal(s.remainingMs, 10 * M);
  assert.equal(P.pauseTimer(P.pauseTimer(t, 50 * M), 60 * M).pausedAt, 50 * M, '두 번 멈춰도 처음 멈춘 시각');
  assert.deepEqual(P.resumeTimer(t, 70 * M), t, '안 멈췄으면 그대로');
});

test('소리: 정리, 상황별 고르기, 간격, 특정 말풍선', () => {
  const s = SD.normalizeSound({ id: 'a', name: '야호.m4a', ext: 'm4a', on: ['happy', 'nope'], every: 9, vol: 3 });
  assert.deepEqual(s.on, ['happy']);
  assert.equal(s.every, 10, '간격은 정해진 값 중 가까운 것');
  assert.equal(s.vol, 1);
  const list = [s, SD.normalizeSound({ id: 'b', name: 'b', ext: 'mp3', on: ['happy', 'pat'] }), SD.normalizeSound({ id: 'c', name: 'c', ext: 'mp3', on: [], every: 15, enabled: false })];
  assert.deepEqual(SD.candidates(list, 'happy').map((x) => x.id), ['a', 'b']);
  assert.equal(SD.pickSound(list, 'pat', () => 0).id, 'b');
  assert.equal(SD.pickSound(list, 'done', () => 0), null);
  // 간격: 꺼 둔 소리는 안 울림
  const on = [SD.normalizeSound({ id: 'd', name: 'd', ext: 'mp3', every: 15 })];
  assert.deepEqual(SD.dueByInterval(on, {}, 0, 0), [], '앱 켠 직후엔 아직');
  assert.deepEqual(SD.dueByInterval(on, {}, 0, 15 * M).map((x) => x.id), ['d']);
  assert.deepEqual(SD.dueByInterval(on, { d: 10 * M }, 0, 20 * M), []);
  assert.deepEqual(SD.dueByInterval(list.slice(1), {}, 0, 99 * M), [], 'every 없거나 꺼짐');
  // 특정 말풍선
  assert.equal(SD.soundForLine({ '힘내!': 'a' }, list, '힘내!').id, 'a');
  assert.equal(SD.soundForLine({ '힘내!': 'zzz' }, list, '힘내!'), null, '지운 소리면 없음');
});
