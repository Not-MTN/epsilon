/**
 * Deterministic, DOM-free models for every virtual lab.
 * Kept free of imports so scripts/test-core.mjs can transpile and test this file alone.
 */

const G = 9.8;
const R_GAS = 8.314;

/* =====================================================================
 * Physics: incline in FREE mode (corrected sign model)
 * x is measured up-slope from the launch point; v is the up-slope velocity.
 *   moving up   (v > 0): a = −g (sin θ + μ cos θ)
 *   moving down (v < 0): a = −g (sin θ − μ cos θ)
 *   at rest     (v = 0): if μ ≥ tan θ the block is held (a = 0),
 *                        otherwise it slides down with a = −g (sin θ − μ cos θ)
 * ===================================================================== */

export type InclineSample = {t: number; x: number; v: number; a: number};
export type InclineRun = {
  samples: InclineSample[];
  stop: 'top' | 'bottom' | 'held' | 'time';
  tEnd: number;
  /** acceleration when the block is moving up (negative value means decelerating) */
  aUp: number;
  /** acceleration when the block is moving down (positive value means it accelerates down-slope) */
  aDown: number;
  holdable: boolean;
};

export function simulateIncline(thetaDeg: number, mu: number, v0: number, opts: {tMax?: number; dt?: number; limit?: number} = {}): InclineRun {
  const tMax = opts.tMax ?? 8;
  const dt = opts.dt ?? 0.005;
  const limit = opts.limit ?? 36;
  const th = (thetaDeg * Math.PI) / 180;
  const s = Math.sin(th), c = Math.cos(th);
  const holdable = mu >= Math.tan(th);
  const aUp = -G * (s + mu * c);
  const aDown = -G * (s - mu * c);
  const samples: InclineSample[] = [{t: 0, x: 0, v: v0, a: v0 > 0 ? aUp : holdable ? 0 : aDown}];
  let t = 0, x = 0, v = v0;
  let stop: InclineRun['stop'] = 'time';
  while (t < tMax - 1e-12) {
    let a: number;
    if (Math.abs(v) < 1e-12) {
      if (holdable) { stop = 'held'; break; }
      a = aDown;
    } else if (v > 0) {
      a = aUp;
    } else {
      a = aDown;
    }
    const vNew = v + a * dt;
    if (v > 0 && vNew <= 0) {
      if (holdable) { v = 0; t += dt; stop = 'held'; samples.push({t, x, v: 0, a: 0}); break; }
    }
    // when a non-holdable block would cross zero exactly, keep the sign-change consistent
    v = vNew;
    const xNew = x + v * dt;
    t += dt;
    if (xNew >= limit) { x = limit; stop = 'top'; samples.push({t, x, v, a}); break; }
    if (xNew <= -limit) { x = -limit; stop = 'bottom'; samples.push({t, x, v, a}); break; }
    x = xNew;
    samples.push({t, x, v, a});
  }
  return {samples, stop, tEnd: t, aUp, aDown, holdable};
}

/** Linear interpolation over a sample list for a chosen field. */
export function sampleAt(samples: InclineSample[], t: number, key: 'x' | 'v'): number {
  if (samples.length === 0) return 0;
  if (t <= samples[0].t) return samples[0][key];
  const last = samples[samples.length - 1];
  if (t >= last.t) return last[key];
  let lo = 0, hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= t) lo = mid; else hi = mid;
  }
  const a = samples[lo], b = samples[hi];
  const f = (t - a.t) / (b.t - a.t || 1);
  return a[key] + (b[key] - a[key]) * f;
}

/* =====================================================================
 * Physics: mass–spring oscillator (wave optics bench)
 * ===================================================================== */

export function springPeriod(m: number, k: number): number {
  return 2 * Math.PI * Math.sqrt(m / k);
}

export type SpringState = {x: number; v: number; K: number; U: number; E: number; omega: number; period: number};

/** Undamped: x = A cos(ωt). Damped: x = A e^{−γt} cos(ω_d t) with ω_d = √(ω² − γ²). */
export function springState(A: number, m: number, k: number, t: number, gamma = 0): SpringState {
  const omega = Math.sqrt(k / m);
  const period = springPeriod(m, k);
  if (gamma <= 0) {
    const x = A * Math.cos(omega * t);
    const v = -A * omega * Math.sin(omega * t);
    const K = 0.5 * m * v * v;
    const U = 0.5 * k * x * x;
    return {x, v, K, U, E: 0.5 * k * A * A, omega, period};
  }
  const wd = Math.sqrt(Math.max(0, omega * omega - gamma * gamma));
  const env = A * Math.exp(-gamma * t);
  const x = env * Math.cos(wd * t);
  const v = -env * (gamma * Math.cos(wd * t) + wd * Math.sin(wd * t));
  const K = 0.5 * m * v * v;
  const U = 0.5 * k * x * x;
  return {x, v, K, U, E: K + U, omega, period};
}

/* =====================================================================
 * Physics: ideal gas in a cylinder (PV = nRT, P in kPa, V in litres, T in kelvin)
 * ===================================================================== */

export type GasProcess = 'isothermal' | 'isobaric' | 'isochoric';
export type GasState = {n: number; T: number; V: number; P: number};

export const gasPressureKPa = (n: number, T: number, V: number): number => (n * R_GAS * T) / V;
export const gasVolumeL = (n: number, T: number, P: number): number => (n * R_GAS * T) / P;
export const gasTempK = (P: number, V: number, n: number): number => (P * V) / (n * R_GAS);

/** Change volume while respecting the active process lock. Returns the new consistent state. */
export function changeVolume(s: GasState, V: number, process: GasProcess): GasState {
  if (process === 'isochoric') return s;
  if (process === 'isothermal') return {...s, V, P: gasPressureKPa(s.n, s.T, V)};
  // isobaric: pressure fixed, temperature follows
  return {...s, V, T: gasTempK(s.P, V, s.n)};
}

/** Change temperature while respecting the active process lock. */
export function changeTemp(s: GasState, T: number, process: GasProcess): GasState {
  if (process === 'isothermal') return s;
  if (process === 'isobaric') return {...s, T, V: gasVolumeL(s.n, T, s.P)};
  return {...s, T, P: gasPressureKPa(s.n, T, s.V)};
}

/** Work done BY the gas during a process from V1 to V2 (kJ). */
export function gasWork(process: GasProcess, s: GasState, V2: number): number {
  if (process === 'isochoric') return 0;
  if (process === 'isobaric') return s.P * (V2 - s.V); // kPa·L = J
  return (s.n * R_GAS * s.T * Math.log(V2 / s.V)) / 1; // J (V in L cancels in the ratio)
}

/* =====================================================================
 * Chemistry: Arrhenius kinetics and first-order concentration–time
 * ===================================================================== */

export const K_REF = 0.05;        // s⁻¹ at T_ref with the uncatalysed barrier
export const T_REF = 300;         // K
export const EA_BASE = 60;        // kJ/mol without catalyst
export const EA_CATALYST = 55;    // kJ/mol with catalyst (barrier lowered)

/**
 * Arrhenius: k = A·e^{−Ea/RT}. The pre-exponential factor A is fixed so that
 * k(T_ref, Ea_base) = k_ref; changing Ea (catalyst) or T then moves k physically.
 */
export function arrheniusRate(TK: number, EaKJ: number, kRef = K_REF): number {
  const lnA = Math.log(kRef) + (EA_BASE * 1000) / (R_GAS * T_REF);
  return Math.exp(lnA - (EaKJ * 1000) / (R_GAS * TK));
}

export function halfLife(k: number): number {
  return Math.LN2 / k;
}

/** Reactant fraction remaining at time t for a first-order step: [A]/[A]0 = e^{−kt}. */
export function reactantFraction(k: number, t: number): number {
  return Math.exp(-k * Math.max(0, t));
}

export function timeToProductFraction(k: number, fraction: number): number {
  return -Math.log(1 - fraction) / k;
}

/* =====================================================================
 * Mathematics: function transformations g(x) = a·f(b(x − h)) + k
 * ===================================================================== */

export type ParentId = 'sq' | 'abs' | 'sqrt' | 'cube' | 'sin';
export const PARENTS: Record<ParentId, {label: string; f: (x: number) => number; domain: [number, number]; range: [number, number]; monotoneOnDomain: boolean}> = {
  sq: {label: 'x²', f: x => x * x, domain: [-Infinity, Infinity], range: [0, Infinity], monotoneOnDomain: false},
  abs: {label: '|x|', f: x => Math.abs(x), domain: [-Infinity, Infinity], range: [0, Infinity], monotoneOnDomain: false},
  sqrt: {label: '√x', f: x => (x < 0 ? NaN : Math.sqrt(x)), domain: [0, Infinity], range: [0, Infinity], monotoneOnDomain: true},
  cube: {label: 'x³', f: x => x * x * x, domain: [-Infinity, Infinity], range: [-Infinity, Infinity], monotoneOnDomain: true},
  sin: {label: 'sin(x)', f: x => Math.sin(x), domain: [-Infinity, Infinity], range: [-1, 1], monotoneOnDomain: false},
};

export type Transform = {a: number; b: number; h: number; k: number};

export function transformedValue(p: ParentId, t: Transform, x: number): number {
  return t.a * PARENTS[p].f(t.b * (x - t.h)) + t.k;
}

/**
 * Domain of g. Inner variable u = b(x − h) must lie in the parent's domain.
 * Returns [lo, hi] in x (±Infinity allowed); b = 0 is a constant function, handled by callers.
 */
export function transformedDomain(p: ParentId, t: Transform): [number, number] {
  const [dLo, dHi] = PARENTS[p].domain;
  if (t.b === 0) return [-Infinity, Infinity];
  const toX = (u: number) => t.h + u / t.b;
  const a1 = toX(dLo), a2 = toX(dHi);
  const lo = Math.min(a1, a2), hi = Math.max(a1, a2);
  return [Number.isFinite(lo) ? lo : -Infinity, Number.isFinite(hi) ? hi : Infinity];
}

/** Range of g, ignoring a = 0 (constant). */
export function transformedRange(p: ParentId, t: Transform): [number, number] {
  const [rLo, rHi] = PARENTS[p].range;
  if (t.a === 0) return [t.k, t.k];
  const m1 = t.a * rLo + t.k, m2 = t.a * rHi + t.k;
  const lo = Math.min(m1, m2), hi = Math.max(m1, m2);
  return [lo, hi];
}

/** One-to-one (horizontal line test) on the domain, decided by sampling the sign of the slope. */
export function isOneToOne(p: ParentId, t: Transform, window = 12, samples = 400): boolean {
  const [dLo, dHi] = transformedDomain(p, t);
  const lo = Math.max(dLo, -window), hi = Math.min(dHi, window);
  if (!(hi > lo) || t.a === 0 || t.b === 0) return false;
  const g = (x: number) => transformedValue(p, t, x);
  let sign = 0;
  for (let i = 1; i < samples; i++) {
    const x0 = lo + ((hi - lo) * (i - 1)) / samples;
    const x1 = lo + ((hi - lo) * i) / samples;
    const d = g(x1) - g(x0);
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) continue;
    const s = Math.sign(d);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/** Inverse of a one-to-one g on its range: solves y = g(x) for x. Returns NaN if no real solution. */
export function inverseTransform(p: ParentId, t: Transform, y: number): number {
  const u = (y - t.k) / t.a;
  let inner: number;
  if (p === 'sq') inner = u < 0 ? NaN : Math.sqrt(u);
  else if (p === 'abs') inner = u < 0 ? NaN : u;
  else if (p === 'sqrt') inner = u < 0 ? NaN : u * u;
  else if (p === 'cube') inner = Math.cbrt(u);
  else inner = Math.asin(Math.max(-1, Math.min(1, u)));
  return t.h + inner / t.b;
}

/* =====================================================================
 * Mathematics: limits, one-sided behaviour and continuity classification
 * ===================================================================== */

export type LimitCase = 'hole' | 'jump' | 'asymptote' | 'smooth';
export const LIMIT_CASES: Record<LimitCase, {label: string; c: number; f: (x: number) => number; valueAtC: number | null; leftLimit: number | null; rightLimit: number | null; kind: string}> = {
  hole: {label: 'حفره قابل رفع', c: 2, f: x => (x === 2 ? NaN : (x * x - 4) / (x - 2)), valueAtC: null, leftLimit: 4, rightLimit: 4, kind: 'removable'},
  jump: {label: 'ناپیوستگی پرشی', c: 1, f: x => (x < 1 ? x + 1 : x + 3), valueAtC: 4, leftLimit: 2, rightLimit: 4, kind: 'jump'},
  asymptote: {label: 'مجانب قائم', c: 1, f: x => (x === 1 ? NaN : 1 / (x - 1)), valueAtC: null, leftLimit: -Infinity, rightLimit: Infinity, kind: 'infinite'},
  smooth: {label: 'پیوسته', c: 1, f: x => x * x + 1, valueAtC: 2, leftLimit: 2, rightLimit: 2, kind: 'continuous'},
};

/** Numerical one-sided limit estimates at distance d from c (the same convention used by the lab table). */
export function probeLimits(k: LimitCase, d: number): {left: number; right: number; fLeft: number; fRight: number} {
  const L = LIMIT_CASES[k];
  return {left: L.f(L.c - d), right: L.f(L.c + d), fLeft: L.f(L.c - d), fRight: L.f(L.c + d)};
}

export type ContinuityCheck = {defined: boolean; limitExists: boolean; limitEqualsValue: boolean; continuous: boolean};
export function continuityChecklist(k: LimitCase): ContinuityCheck {
  const L = LIMIT_CASES[k];
  const defined = L.valueAtC !== null;
  const limitExists = Number.isFinite(L.leftLimit as number) && Number.isFinite(L.rightLimit as number) && L.leftLimit === L.rightLimit;
  const limitEqualsValue = defined && limitExists && L.valueAtC === L.leftLimit;
  return {defined, limitExists, limitEqualsValue, continuous: defined && limitExists && limitEqualsValue};
}

/* =====================================================================
 * Discrete math: counting
 * ===================================================================== */

export function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) return NaN;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

/** P(n, r) = n! / (n − r)!  */
export function permutationCount(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  return factorial(n) / factorial(n - r);
}

/** C(n, r) = n! / (r! (n − r)!)  */
export function combinationCount(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  return factorial(n) / (factorial(r) * factorial(n - r));
}

/** Pigeonhole: with n objects in k boxes, some box holds at least ⌈n/k⌉ objects. */
export function pigeonholeGuarantee(n: number, k: number): number {
  return Math.ceil(n / k);
}

/** First `limit` r-permutations of the first n letters, lexicographic. */
export function listPermutations(items: string[], r: number, limit: number): string[][] {
  const out: string[][] = [];
  const used = new Array(items.length).fill(false);
  const cur: string[] = [];
  const rec = () => {
    if (out.length >= limit) return;
    if (cur.length === r) { out.push([...cur]); return; }
    for (let i = 0; i < items.length; i++) {
      if (used[i]) continue;
      used[i] = true; cur.push(items[i]);
      rec();
      cur.pop(); used[i] = false;
      if (out.length >= limit) return;
    }
  };
  rec();
  return out;
}

/** First `limit` r-combinations of the items, lexicographic (each subset listed once). */
export function listCombinations(items: string[], r: number, limit: number): string[][] {
  const out: string[][] = [];
  const cur: string[] = [];
  const rec = (start: number) => {
    if (out.length >= limit) return;
    if (cur.length === r) { out.push([...cur]); return; }
    for (let i = start; i < items.length; i++) {
      cur.push(items[i]);
      rec(i + 1);
      cur.pop();
      if (out.length >= limit) return;
    }
  };
  rec(0);
  return out;
}

/* =====================================================================
 * Geometry: conic sections (centred ellipse / circle, parabola y² = 4px)
 * ===================================================================== */

export type EllipseParams = {a: number; b: number};

export function ellipseFoci(p: EllipseParams): {c: number; f1: [number, number]; f2: [number, number]; e: number} {
  const c = Math.sqrt(Math.max(0, p.a * p.a - p.b * p.b));
  return {c, f1: [-c, 0], f2: [c, 0], e: p.a === 0 ? 0 : c / p.a};
}

export function ellipsePoint(p: EllipseParams, t: number): [number, number] {
  return [p.a * Math.cos(t), p.b * Math.sin(t)];
}

/** Sum of focal distances; equals 2a for every point on the ellipse. */
export function focalSum(p: EllipseParams, pt: [number, number]): number {
  const {f1, f2} = ellipseFoci(p);
  const d1 = Math.hypot(pt[0] - f1[0], pt[1] - f1[1]);
  const d2 = Math.hypot(pt[0] - f2[0], pt[1] - f2[1]);
  return d1 + d2;
}

/** Parabola y² = 4p x: focus (p, 0), directrix x = −p. Distance to focus equals distance to directrix. */
export function parabolaPoint(p: number, t: number): [number, number] {
  return [t * t / (4 * p), t];
}

export function parabolaFocusDistance(p: number, pt: [number, number]): {toFocus: number; toDirectrix: number} {
  return {toFocus: Math.hypot(pt[0] - p, pt[1]), toDirectrix: Math.abs(pt[0] + p)};
}

/* =====================================================================
 * Geometry: Thales' theorem and similarity
 * ===================================================================== */

/** A line parallel to the base cuts AB at D and AC at E: AD/AB = AE/AC. Returns both ratios. */
export function thalesRatios(AB: number, AC: number, AD: number, AE: number) {
  return {ratioSide: AD / AB, ratioOther: AE / AC, equal: Math.abs(AD / AB - AE / AC) < 1e-9};
}

/** Similar figures with linear ratio k have area ratio k² and perimeter ratio k. */
export function similarityRatios(k: number, area: number, perimeter: number) {
  return {area: area * k * k, perimeter: perimeter * k};
}

/* =====================================================================
 * Biology: action potential, all-or-none threshold
 * ===================================================================== */

export const REST_MV = -70;
export const THRESHOLD_MV = -55;
export const PEAK_MV = 30;
export const HYPER_MV = -80;

/** Spike triggers only if the depolarised potential reaches the threshold; otherwise decays passively. */
export function spikeTriggered(stimulusPeakMv: number): boolean {
  return stimulusPeakMv >= THRESHOLD_MV;
}

export type AP = {t: number; v: number; phase: 'rest' | 'depolarisation' | 'repolarisation' | 'hyperpolarisation' | 'subthreshold'};

/**
 * Membrane potential over t (ms) for a stimulus that depolarises the membrane to `stimulusMv` at t = 1 ms.
 * Subthreshold: a passive bump decays back to rest. Suprathreshold: the same full spike every time.
 */
export function actionPotentialTrace(stimulusMv: number, tEndMs = 6, dt = 0.05): AP[] {
  const out: AP[] = [];
  const spike = spikeTriggered(stimulusMv);
  for (let t = 0; t <= tEndMs + 1e-9; t += dt) {
    const tt = Number(t.toFixed(3));
    let v: number, phase: AP['phase'];
    if (tt < 1) {
      v = REST_MV;
      phase = 'rest';
    } else if (!spike) {
      const amp = stimulusMv - REST_MV;
      v = REST_MV + amp * Math.exp(-(tt - 1) / 0.6);
      phase = 'subthreshold';
    } else if (tt < 1.8) {
      v = REST_MV + ((PEAK_MV - REST_MV) * (tt - 1)) / 0.8;
      phase = 'depolarisation';
    } else if (tt < 2.8) {
      v = PEAK_MV + ((HYPER_MV - PEAK_MV) * (tt - 1.8)) / 1.0;
      phase = 'repolarisation';
    } else if (tt < 4.2) {
      v = HYPER_MV + ((REST_MV - HYPER_MV) * (tt - 2.8)) / 1.4;
      phase = 'hyperpolarisation';
    } else {
      v = REST_MV;
      phase = 'rest';
    }
    out.push({t: tt, v, phase});
  }
  return out;
}

export function apPeak(trace: AP[]): number {
  return trace.reduce((m, p) => Math.max(m, p.v), -Infinity);
}

/* =====================================================================
 * Biology: mitosis chromosome bookkeeping and enzyme activity
 * ===================================================================== */

export const MITOSIS_PHASES = [
  {id: 'interphase', title: 'interphase', fa: 'interphase · میان‌فاز', copies: 'DNA همانندسازی می‌شود'},
  {id: 'prophase', title: 'prophase', fa: 'پروفاز', copies: 'کروموزوم‌ها فشرده و دوکی شکل می‌گیرد'},
  {id: 'metaphase', title: 'metaphase', fa: 'متافاز', copies: 'کروموزوم‌ها در صفحهٔ استوایی قرار می‌گیرند'},
  {id: 'anaphase', title: 'anaphase', fa: 'آنافاز', copies: 'کروماتیدهای خواهری به دو قطب می‌روند'},
  {id: 'telophase', title: 'telophase', fa: 'تلوفاز', copies: 'دو هسته تشکیل می‌شود'},
  {id: 'cytokinesis', title: 'cytokinesis', fa: 'سیتوکینز', copies: 'دو یاخته دختری با 2n کروموزوم'},
] as const;

/** Each daughter cell of mitosis keeps the parent's diploid number. */
export function daughterChromosomeCount(diploid: number): number {
  return diploid;
}

/** Enzyme activity (fraction of optimum): bell curve in temperature and pH, collapsing above denaturation. */
export function enzymeActivity(tempC: number, pH: number, opt: {tOpt: number; pHOpt: number; tDenature: number; sigmaT?: number; sigmaPH?: number}): number {
  const sT = opt.sigmaT ?? 9, sP = opt.sigmaPH ?? 1.1;
  const bellT = Math.exp(-(((tempC - opt.tOpt) / sT) ** 2));
  const bellP = Math.exp(-(((pH - opt.pHOpt) / sP) ** 2));
  const denatured = tempC > opt.tDenature ? Math.exp(-((tempC - opt.tDenature) / 4)) : 1;
  return bellT * bellP * denatured;
}

export const ENZYMES = {
  amylase: {label: 'آمیلاز بزاقی', tOpt: 37, pHOpt: 6.8, tDenature: 50},
  pepsin: {label: 'پپسین معده', tOpt: 37, pHOpt: 2, tDenature: 50},
} as const;

/* =====================================================================
 * Electricity: series / parallel with internal battery resistance
 * ===================================================================== */

export const FUSE_A = 3; // safe current limit of the bench fuse (A)

export type CircuitTopology = 'series' | 'parallel';
export type CircuitInput = {
  emf: number;            // ε, volts
  r: number;              // internal resistance, Ω
  lampOhm: number;        // lamp resistance, Ω
  extraOhm: number | null; // second resistor, or null when it is not installed
  topology: CircuitTopology;
  closed: boolean;
};
export type CircuitState = {
  Req: number;      // external equivalent resistance (Ω)
  I: number;        // total current (A); Infinity for a dead short
  VT: number;       // terminal voltage ε − I·r (V)
  Ilamp: number;    // current through the lamp branch (A)
  Iextra: number;   // current through the extra resistor (A)
  Pext: number;     // power delivered to the external circuit (W)
  Pint: number;     // power wasted inside the battery (W)
  overload: boolean;
};

/**
 * Ideal wires, one lamp and an optional resistor.
 * Series: Req = R_lamp + R_extra. Parallel: Req = R_lamp·R_extra / (R_lamp + R_extra).
 * Terminal voltage V_T = ε − I·r (the battery drops voltage across its own resistance).
 */
export function circuitSolve(p: CircuitInput): CircuitState {
  const ext = p.extraOhm;
  let Req: number;
  if (p.topology === 'series') Req = p.lampOhm + (ext ?? 0);
  else Req = ext === null ? p.lampOhm : (p.lampOhm * ext) / (p.lampOhm + ext);

  if (!p.closed) {
    return {Req, I: 0, VT: p.emf, Ilamp: 0, Iextra: 0, Pext: 0, Pint: 0, overload: false};
  }
  const total = Req + p.r;
  if (total <= 0) {
    // ideal source across zero resistance: a dead short, the fuse must trip
    return {Req, I: Infinity, VT: 0, Ilamp: Infinity, Iextra: 0, Pext: 0, Pint: Infinity, overload: true};
  }
  const I = p.emf / total;
  const VT = p.emf - I * p.r;
  let Ilamp: number, Iextra: number;
  if (p.topology === 'series') {
    Ilamp = I;
    Iextra = ext === null ? 0 : I;
  } else {
    Ilamp = VT / p.lampOhm;
    Iextra = ext === null ? 0 : VT / ext;
  }
  return {
    Req, I, VT, Ilamp, Iextra,
    Pext: VT * I,
    Pint: I * I * p.r,
    overload: I > FUSE_A,
  };
}

/* =====================================================================
 * Genetics: Mendelian crosses, Punnett squares, ABO blood groups
 * ===================================================================== */

/** Genotype string with the dominant (capital) allele first, e.g. 'aA' → 'Aa'. */
export const normGenotype = (g: string): string => {
  const [x, y] = [g[0], g[1]];
  return (x === x.toUpperCase() ? x : y).concat(x === x.toUpperCase() ? y : x);
};

/** Punnett square cells for two parents with two alleles each (rows: parent 1, cols: parent 2). */
export function punnettSquare(p1: string, p2: string): string[][] {
  return [0, 1].map(i => [0, 1].map(j => normGenotype(p1[i] + p2[j])));
}

/** Monohybrid cross: counts of each genotype out of 4 and the dominant share. */
export function monohybridRatio(p1: string, p2: string): {counts: Record<string, number>; dominantShare: number} {
  const counts: Record<string, number> = {};
  punnettSquare(p1, p2).flat().forEach(g => { counts[g] = (counts[g] || 0) + 1; });
  const dominant = Object.entries(counts).filter(([g]) => /[A-Z]/.test(g)).reduce((n, [, c]) => n + c, 0);
  return {counts, dominantShare: dominant / 4};
}

/** Dihybrid cross of two parents (each a 2-allele pair per trait): counts of the four phenotypes out of 16. */
export function dihybridPhenotypeCounts(p1: [string, string], p2: [string, string]): Record<'A_B_' | 'A_bb' | 'aaB_' | 'aabb', number> {
  const out = {A_B_: 0, A_bb: 0, aaB_: 0, aabb: 0};
  const combos = (a: string, b: string) => [a[0] + b[0], a[0] + b[1], a[1] + b[0], a[1] + b[1]];
  const ga = combos(p1[0], p2[0]); // trait 1 genotypes (4)
  const gb = combos(p1[1], p2[1]); // trait 2 genotypes (4)
  for (const x of ga) for (const y of gb) {
    const dA = /[A-Z]/.test(x), dB = /[A-Z]/.test(y);
    if (dA && dB) out.A_B_++;
    else if (dA) out.A_bb++;
    else if (dB) out.aaB_++;
    else out.aabb++;
  }
  return out;
}

export type ABOPhenotype = 'A' | 'B' | 'AB' | 'O';
/** Offspring blood-group probabilities for two parents given as allele pairs drawn from {A, B, O}. */
export function aboOffspring(p1: string, p2: string): Record<ABOPhenotype, number> {
  const out: Record<ABOPhenotype, number> = {A: 0, B: 0, AB: 0, O: 0};
  for (const x of [p1[0], p1[1]]) for (const y of [p2[0], p2[1]]) {
    const s = [x, y].sort().join('');
    const pheno: ABOPhenotype = s === 'AB' ? 'AB' : s.includes('A') ? 'A' : s.includes('B') ? 'B' : 'O';
    out[pheno] += 0.25;
  }
  return out;
}

/* =====================================================================
 * Conics: hyperbola x²/a² − y²/b² = 1
 * ===================================================================== */

/** c = √(a²+b²); foci (±c, 0); asymptote slope ±b/a; eccentricity e = c/a > 1. */
export function hyperbolaFoci(p: {a: number; b: number}): {c: number; f1: [number, number]; f2: [number, number]; e: number; slope: number} {
  const c = Math.sqrt(p.a * p.a + p.b * p.b);
  return {c, f1: [-c, 0], f2: [c, 0], e: c / p.a, slope: p.b / p.a};
}

/** Constant difference of focal distances |d1 − d2| = 2a for every point on the hyperbola. */
export function focalDifference(p: {a: number; b: number}, pt: [number, number]): number {
  const {f1, f2} = hyperbolaFoci(p);
  return Math.abs(Math.hypot(pt[0] - f1[0], pt[1] - f1[1]) - Math.hypot(pt[0] - f2[0], pt[1] - f2[1]));
}

/** A point on the right branch: x = a·cosh t, y = b·sinh t. */
export function hyperbolaPoint(p: {a: number; b: number}, t: number): [number, number] {
  return [p.a * Math.cosh(t), p.b * Math.sinh(t)];
}
