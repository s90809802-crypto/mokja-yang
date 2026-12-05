// 뽀모도로 계획(반복 횟수·공부·휴식 시간)과 시작 시각으로 지금 상태를 계산하는 순수 함수
(function (root) {
  const LIMITS = { rounds: [1, 8], focusMin: [5, 90], breakMin: [1, 30] };
  const DEFAULT_PLAN = { rounds: 4, focusMin: 25, breakMin: 5 };

  function clampPlan(p = {}) {
    const out = {};
    for (const k of Object.keys(LIMITS)) {
      const [lo, hi] = LIMITS[k];
      const v = Math.round(Number(p[k]));
      out[k] = Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : DEFAULT_PLAN[k];
    }
    return out;
  }

  // 공부 → 휴식 → 공부 … 마지막 공부 뒤에는 휴식 없이 끝
  function pomodoroState(planIn, startedAt, now) {
    const plan = clampPlan(planIn);
    const f = plan.focusMin * 60e3;
    const b = plan.breakMin * 60e3;
    let t = Math.max(0, now - startedAt);
    for (let round = 1; round <= plan.rounds; round++) {
      if (t < f) return { phase: 'focus', round, rounds: plan.rounds, remainingMs: f - t };
      t -= f;
      if (round === plan.rounds) break;
      if (t < b) return { phase: 'break', round, rounds: plan.rounds, remainingMs: b - t };
      t -= b;
    }
    return { phase: 'done', round: plan.rounds, rounds: plan.rounds, remainingMs: 0 };
  }

  function totalMinutes(planIn) {
    const p = clampPlan(planIn);
    return p.rounds * p.focusMin + (p.rounds - 1) * p.breakMin;
  }

  function formatMs(ms) {
    const s = Math.ceil(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  // 잠시 멈춤을 지원하는 타이머: 멈춘 시간만큼 시작 시각을 뒤로 민다
  const startTimer = (now) => ({ startedAt: now, pausedMs: 0, pausedAt: 0 });
  const pauseTimer = (t, now) => (t.pausedAt ? t : { ...t, pausedAt: now });
  const resumeTimer = (t, now) => (t.pausedAt ? { ...t, pausedMs: t.pausedMs + (now - t.pausedAt), pausedAt: 0 } : t);
  function timerState(plan, t, now) {
    const st = pomodoroState(plan, t.startedAt + t.pausedMs, t.pausedAt || now);
    return { ...st, paused: !!t.pausedAt };
  }

  const api = { LIMITS, DEFAULT_PLAN, clampPlan, pomodoroState, totalMinutes, formatMs, startTimer, pauseTimer, resumeTimer, timerState };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Pomodoro = api;
})(typeof window !== 'undefined' ? window : globalThis);
