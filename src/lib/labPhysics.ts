/**
 * Pure physics / chemistry models for the virtual labs.
 * No DOM, no React: these functions are unit-tested through `npm run test:core`.
 */

/* ---------------- Circuit: Ohm's law ---------------- */

export type CircuitInput = {
  /** battery EMF in volts */
  voltage: number;
  /** extra series resistor in ohms (0 when the student removes it) */
  resistorOhm: number;
  /** lamp filament resistance in ohms (fixed for the bench) */
  lampOhm: number;
  /** knife switch closed? */
  switchClosed: boolean;
};

export type CircuitState = {
  rTotal: number;
  current: number;
  vLamp: number;
  powerLamp: number;
  closed: boolean;
};

/** Series circuit: I = V / R_total when closed; I = 0 when the switch is open. */
export function solveCircuit(input: CircuitInput): CircuitState {
  const rTotal = Math.max(1e-9, input.resistorOhm + input.lampOhm);
  const closed = input.switchClosed;
  const current = closed ? input.voltage / rTotal : 0;
  const vLamp = current * input.lampOhm;
  const powerLamp = current * current * input.lampOhm; // P = I² R
  return {rTotal, current, vLamp, powerLamp, closed};
}

/* ---------------- Titration: strong acid + strong base ---------------- */

export type TitrationInput = {
  /** analyte HCl molarity (mol/L) */
  acidM: number;
  /** analyte volume (mL) */
  acidMl: number;
  /** titrant NaOH molarity (mol/L) */
  baseM: number;
  /** titrant volume added (mL) */
  baseMl: number;
};

export type TitrationState = {
  pH: number;
  pOH: number;
  /** total volume in mL */
  totalMl: number;
  /** moles (mmol) remaining, sign tells who is in excess */
  excessMmol: number;
  zone: 'acidic' | 'equivalence' | 'basic';
};

/** Exact strong acid–strong base pH. Volumes in mL, molarities in mol/L → mmol = M × mL. */
export function titrationPH(input: TitrationInput): TitrationState {
  const nAcid = input.acidM * input.acidMl; // mmol H+
  const nBase = input.baseM * input.baseMl; // mmol OH-
  const totalMl = input.acidMl + input.baseMl;
  const diff = nAcid - nBase;
  const EPS = 1e-9;
  if (Math.abs(diff) < EPS) {
    return {pH: 7, pOH: 7, totalMl, excessMmol: 0, zone: 'equivalence'};
  }
  if (diff > 0) {
    const h = diff / totalMl; // mol/L because mmol / mL = mol / L
    const pH = -Math.log10(h);
    return {pH, pOH: 14 - pH, totalMl, excessMmol: diff, zone: 'acidic'};
  }
  const oh = -diff / totalMl;
  const pOH = -Math.log10(oh);
  return {pH: 14 - pOH, pOH, totalMl, excessMmol: diff, zone: 'basic'};
}

export type IndicatorId = 'phenolphthalein' | 'bromothymol' | 'methylOrange';

export const INDICATORS: Record<IndicatorId, {label: string; range: [number, number]}> = {
  phenolphthalein: {label: 'فنل‌فتالئین', range: [8.2, 10.0]},
  bromothymol: {label: 'برموتیمول بلو', range: [6.0, 7.6]},
  methylOrange: {label: 'متیل اورنج', range: [3.1, 4.4]},
};

/** Returns an sRGB hex colour for the solution given the indicator and pH. Smooth blends across the transition range. */
export function indicatorColor(id: IndicatorId, pH: number): string {
  const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] =>
    [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const hex = (c: [number, number, number]) => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const [lo, hi] = INDICATORS[id].range;
  const t = Math.max(0, Math.min(1, (pH - lo) / (hi - lo)));
  if (id === 'phenolphthalein') {
    // colourless → faint pink → deep magenta
    const base: [number, number, number] = [248, 248, 252];
    const mid: [number, number, number] = [244, 170, 214];
    const end: [number, number, number] = [192, 22, 124];
    return hex(t < 0.5 ? mix(base, mid, t * 2) : mix(mid, end, (t - 0.5) * 2));
  }
  if (id === 'bromothymol') {
    // yellow → green → royal blue
    const yellow: [number, number, number] = [250, 204, 21];
    const green: [number, number, number] = [16, 185, 129];
    const blue: [number, number, number] = [37, 84, 235];
    return hex(t < 0.5 ? mix(yellow, green, t * 2) : mix(green, blue, (t - 0.5) * 2));
  }
  // methyl orange: red → orange → yellow
  const red: [number, number, number] = [220, 38, 38];
  const orange: [number, number, number] = [249, 115, 22];
  const yellow: [number, number, number] = [250, 204, 21];
  return hex(t < 0.5 ? mix(red, orange, t * 2) : mix(orange, yellow, (t - 0.5) * 2));
}

/* ---------------- Incline challenge ---------------- */

const G = 9.8;

/**
 * Block launched UP a frictionless-free incline with speed v0 (m/s).
 * Deceleration going up: g (sin θ + μ cos θ). Distance to stop: v0² / (2 a).
 * Returns metres along the ramp from the launch point, and whether it slides back (μ < tan θ).
 */
export function inclineStop(thetaDeg: number, mu: number, v0: number) {
  const th = (thetaDeg * Math.PI) / 180;
  const a = G * (Math.sin(th) + mu * Math.cos(th));
  const distance = (v0 * v0) / (2 * a);
  const staysPut = mu >= Math.tan(th);
  return {distance, staysPut, aUp: a};
}

/** The three progressive challenges: target stop-distance band (metres on the ramp). */
export const INCLINE_CHALLENGES: ReadonlyArray<{id: number; title: string; target: [number, number]; v0: number; goal: string}> = [
  {id: 1, title: 'توقف در منطقهٔ سبز', target: [2.2, 3.2], v0: 6, goal: 'زاویه را طوری تنظیم کن که جعبه پس از پرتاب دقیقاً در منطقهٔ سبز بایستد.'},
  {id: 2, title: 'شیب تندتر، اصطکاک بیشتر', target: [1.6, 2.1], v0: 6, goal: 'این بار منطقهٔ سبز نزدیک‌تر است؛ زاویهٔ شیب بالاتر و μ بزرگ‌تری بیاب که جعبه همچنان دقیقاً در منطقهٔ سبز بایستد.'},
  {id: 3, title: 'ایستادن بدون لغزش', target: [1.0, 1.6], v0: 6, goal: 'جعبه باید بایستد و پس از توقف به عقب نلغزد؛ یعنی μ ≥ tan θ.'},
];

export function challengeSuccess(c: {target: [number, number]; v0: number}, thetaDeg: number, mu: number): boolean {
  const {distance, staysPut} = inclineStop(thetaDeg, mu, c.v0);
  const inZone = distance >= c.target[0] && distance <= c.target[1];
  return inZone && staysPut;
}

/* ---------------- Graph theory helpers ---------------- */

export function degreeSum(degrees: number[]): number {
  return degrees.reduce((a, b) => a + b, 0);
}

export function oddVertexCount(degrees: number[]): number {
  return degrees.filter(d => d % 2 === 1).length;
}

export function isCycleGraph(vertexCount: number, degrees: number[], connected: boolean): boolean {
  return vertexCount >= 3 && degrees.every(d => d === 2) && connected;
}

export function isConnected(vertexCount: number, edges: ReadonlyArray<readonly [number, number]>): boolean {
  if (vertexCount === 0) return true;
  const parent = Array.from({length: vertexCount}, (_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  edges.forEach(([a, b]) => { if (a < vertexCount && b < vertexCount) parent[find(a)] = find(b); });
  const root = find(0);
  return Array.from({length: vertexCount}, (_, i) => find(i)).every(r => r === root);
}
