const test = require('node:test');
const assert = require('node:assert');
const { clampPlan, pomodoroState, totalMinutes, formatMs } = require('../src/shared/pomodoro.js');

const MIN = 60e3;
const plan = { rounds: 3, focusMin: 25, breakMin: 5 };

test('clampPlan keeps values in range and fills defaults', () => {
  assert.deepStrictEqual(clampPlan({ rounds: 0, focusMin: 200, breakMin: 0.4 }), { rounds: 1, focusMin: 90, breakMin: 1 });
  assert.deepStrictEqual(clampPlan({}), { rounds: 4, focusMin: 25, breakMin: 5 });
  assert.deepStrictEqual(clampPlan({ rounds: '3', focusMin: '50', breakMin: 'x' }), { rounds: 3, focusMin: 50, breakMin: 5 });
});

test('pomodoroState walks focus → break → focus … → done', () => {
  assert.deepStrictEqual(pomodoroState(plan, 0, 0), { phase: 'focus', round: 1, rounds: 3, remainingMs: 25 * MIN });
  assert.deepStrictEqual(pomodoroState(plan, 0, 25 * MIN), { phase: 'break', round: 1, rounds: 3, remainingMs: 5 * MIN });
  assert.deepStrictEqual(pomodoroState(plan, 0, 30 * MIN), { phase: 'focus', round: 2, rounds: 3, remainingMs: 25 * MIN });
  assert.strictEqual(pomodoroState(plan, 0, 59 * MIN).phase, 'break');
  assert.strictEqual(pomodoroState(plan, 0, 60 * MIN).round, 3);
  // 마지막 공부 뒤에는 휴식 없음
  assert.strictEqual(pomodoroState(plan, 0, 85 * MIN - 1).phase, 'focus');
  assert.strictEqual(pomodoroState(plan, 0, 85 * MIN).phase, 'done');
});

test('single round has no break', () => {
  assert.strictEqual(pomodoroState({ rounds: 1, focusMin: 10, breakMin: 5 }, 0, 10 * MIN).phase, 'done');
});

test('totalMinutes and formatMs', () => {
  assert.strictEqual(totalMinutes(plan), 85);
  assert.strictEqual(formatMs(25 * MIN), '25:00');
  assert.strictEqual(formatMs(61 * 1000 - 500), '1:01');
  assert.strictEqual(formatMs(0), '0:00');
});
