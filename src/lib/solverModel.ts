/** Pure kinematics and attempt helpers for /solver. No React, no Dexie: unit-tested in test-core. */

export type Kinematics = {x0: number; v0: number; a: number};

/** Position, velocity and displacement at time t for constant acceleration. */
export function kinematicsAt(k: Kinematics, t: number) {
  const tt = Math.max(0, t);
  const v = k.v0 + k.a * tt;
  const dx = k.v0 * tt + 0.5 * k.a * tt * tt;
  return {x: k.x0 + dx, v, acc: k.a, dx};
}

/** Area under v–t from 0 to t. Equals the displacement, so the shaded region is the answer. */
export function displacementArea(k: Kinematics, t: number, steps = 200): number {
  const tt = Math.max(0, t);
  let area = 0;
  let prev = k.v0;
  for (let i = 1; i <= steps; i++) {
    const cur = k.v0 + k.a * (tt * i) / steps;
    area += ((prev + cur) / 2) * (tt / steps);
    prev = cur;
  }
  return area;
}

/** Scrubber stages map to time fractions of the total duration: start, plan, compute, result. */
export const STAGE_TIME_FRACTIONS = [0, 0.2, 0.6, 1];

export function stageToTime(stage: number, duration: number): number {
  return STAGE_TIME_FRACTIONS[Math.max(0, Math.min(3, stage))] * duration;
}

/** Result of one attempt at a multiple-choice solver problem. */
export type SolverAttempt = {correct: boolean; choice: number; answer: number; userSec: number; targetSec: number; withinTarget: boolean};

export function evaluateAttempt(choice: number, answer: number, userSec: number, targetSec: number): SolverAttempt {
  return {correct: choice === answer, choice, answer, userSec, targetSec, withinTarget: userSec <= targetSec};
}

/** Row written to telemetrySessions. Same shape as the split timer, plus the solver fields. */
export function attemptSessionRow(attempt: SolverAttempt, problemId: string, chapterId: string, subject: string, now = Date.now()) {
  return {
    chapterId,
    subject,
    timestamp: now,
    readingSec: 0,
    setupSec: 0,
    calcSec: attempt.userSec,
    totalSec: attempt.userSec,
    outcome: attempt.correct ? 'درست' as const : 'نادرست' as const,
    source: 'solver',
    problemId,
    targetSec: attempt.targetSec,
    withinTarget: attempt.withinTarget,
  };
}
