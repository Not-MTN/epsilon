'use client';
import type {ComponentType} from 'react';
import dynamic from 'next/dynamic';
import type {LabKey} from '@/data/labCatalog';

/** One place that maps a catalog lab key to its workspace component (used by the explorer and the lesson embed). */
function Loading() {
  return <div className="lab-panel lx-loading">در حال آماده‌سازی آزمایشگاه…</div>;
}
const load = (f: () => Promise<{default: ComponentType<any>}>) => dynamic(f, {ssr: false, loading: () => <Loading />});

export const LAB_COMPONENTS: Record<LabKey, ComponentType<any>> = {
  circuit: load(() => import('./CircuitSandboxLab')),
  titration: load(() => import('./TitrationSandboxLab')),
  wave: load(() => import('./WaveOpticsLab')),
  thermo: load(() => import('./ThermodynamicsLab')),
  kinetics: load(() => import('./KineticsLab')),
  incline: load(() => import('./PhysicsGraphLab')),
  graph: load(() => import('./GraphTheoryLab')),
  counting: load(() => import('./CombinatoricsLab')),
  calculus: load(() => import('./CalculusFunctionLab')),
  function: load(() => import('./FunctionTransformLab')),
  limit: load(() => import('./LimitContinuityLab')),
  conic: load(() => import('./ConicGeometryLab')),
  thales: load(() => import('./GeometryRatioLab')),
  similarity: load(() => import('./GeometryRatioLab')),
  mitosis: load(() => import('./BiologyCellLab')),
  enzyme: load(() => import('./BiologyEnzymeLab')),
  neuron: load(() => import('./BiologyNeuronLab')),
  genetics: load(() => import('./BiologyGeneticsLab')),
};

/** Props passed to a lab. Geometry needs its mode; the rest take none. */
export function labProps(lab: LabKey): Record<string, unknown> {
  if (lab === 'thales') return {mode: 'thales'};
  if (lab === 'similarity') return {mode: 'similarity'};
  return {};
}

/** Inline SVG schematic (160×92). Uses theme tokens so it reads in light and night skins. */
export function LabThumb({kind}: {kind: LabKey}) {
  const c = {viewBox: '0 0 160 92', className: 'lx-thumb', 'aria-hidden': true as const};
  switch (kind) {
    case 'circuit': return <svg {...c}><rect x="28" y="20" width="104" height="52" rx="6" className="lx-th-wire" fill="none" /><rect x="18" y="36" width="20" height="20" rx="4" className="lx-th-fill" /><rect x="84" y="13" width="24" height="14" rx="4" className="lx-th-fill" /><circle cx="124" cy="46" r="11" className="lx-th-glow" /></svg>;
    case 'titration': return <svg {...c}><rect x="72" y="6" width="8" height="34" rx="2" className="lx-th-glass" /><path d="M 52 60 L 62 44 L 98 44 L 108 60 Q 110 80 96 80 L 64 80 Q 50 80 52 60 Z" className="lx-th-glass" /><path d="M 58 62 L 64 52 L 96 52 L 102 62 L 102 74 L 58 74 Z" className="lx-th-liquid" /></svg>;
    case 'wave': return <svg {...c}><line x1="14" y1="46" x2="146" y2="46" className="lx-th-axis" /><path d="M 14 46 Q 30 10 46 46 T 78 46 T 110 46 T 146 46" className="lx-th-curve" fill="none" /><rect x="112" y="60" width="26" height="14" rx="3" className="lx-th-block" /></svg>;
    case 'thermo': return <svg {...c}><rect x="42" y="34" width="76" height="46" rx="4" className="lx-th-glass" /><rect x="42" y="16" width="76" height="18" rx="3" className="lx-th-block" /><path d="M 16 74 L 16 16" className="lx-th-axis" /><path d="M 16 74 L 150 74" className="lx-th-axis" /><path d="M 26 62 Q 60 56 84 30 T 140 22" className="lx-th-curve" fill="none" /></svg>;
    case 'kinetics': return <svg {...c}><path d="M 14 62 Q 56 62 80 22 Q 104 62 146 62" className="lx-th-curve" fill="none" /><path d="M 14 62 Q 56 62 80 40 Q 104 62 146 62" className="lx-th-tangent" fill="none" /><line x1="14" y1="78" x2="146" y2="78" className="lx-th-axis" /></svg>;
    case 'incline': return <svg {...c}><path d="M 18 76 L 142 76 L 142 22 Z" className="lx-th-fill" /><path d="M 18 76 L 142 22" className="lx-th-wire" /><rect x="86" y="30" width="18" height="12" rx="3" transform="rotate(-23 95 36)" className="lx-th-block" /></svg>;
    case 'graph': return <svg {...c}>{[[34, 22], [80, 14], [126, 30], [62, 70], [106, 72]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" className={i % 2 ? 'lx-th-node odd' : 'lx-th-node'} />)}<line x1="34" y1="22" x2="80" y2="14" className="lx-th-wire" /><line x1="80" y1="14" x2="126" y2="30" className="lx-th-wire" /><line x1="34" y1="22" x2="62" y2="70" className="lx-th-wire" /><line x1="126" y1="30" x2="106" y2="72" className="lx-th-wire" /><line x1="62" y1="70" x2="106" y2="72" className="lx-th-wire" /></svg>;
    case 'counting': return <svg {...c}><rect x="18" y="22" width="40" height="50" rx="4" className="lx-th-glass" /><rect x="60" y="22" width="40" height="50" rx="4" className="lx-th-glass" /><rect x="102" y="22" width="40" height="50" rx="4" className="lx-th-glass" /><circle cx="38" cy="40" r="5" className="lx-th-node" /><circle cx="38" cy="56" r="5" className="lx-th-node" /><circle cx="80" cy="48" r="5" className="lx-th-node odd" /><circle cx="122" cy="40" r="5" className="lx-th-node" /><circle cx="122" cy="56" r="5" className="lx-th-node" /></svg>;
    case 'calculus': return <svg {...c}><line x1="14" y1="78" x2="14" y2="10" className="lx-th-axis" /><line x1="14" y1="78" x2="150" y2="78" className="lx-th-axis" /><path d="M 18 72 Q 60 72 84 40 T 146 14" className="lx-th-curve" /><path d="M 40 62 L 118 30" className="lx-th-tangent" /><circle cx="72" cy="50" r="4.5" className="lx-th-node" /></svg>;
    case 'function': return <svg {...c}><line x1="14" y1="46" x2="146" y2="46" className="lx-th-axis" /><line x1="80" y1="8" x2="80" y2="84" className="lx-th-axis" /><path d="M 40 82 Q 80 82 120 10" className="lx-th-curve" fill="none" /><path d="M 26 80 Q 60 80 100 12" className="lx-th-ghost" fill="none" /></svg>;
    case 'limit': return <svg {...c}><line x1="14" y1="78" x2="146" y2="78" className="lx-th-axis" /><path d="M 14 30 Q 60 30 74 40" className="lx-th-curve" fill="none" /><circle cx="78" cy="30" r="4.5" className="lx-th-glass" /><path d="M 84 52 Q 120 52 146 20" className="lx-th-curve" fill="none" /></svg>;
    case 'conic': return <svg {...c}><ellipse cx="80" cy="46" rx="60" ry="32" className="lx-th-curve" fill="none" /><circle cx="50" cy="46" r="3.5" className="lx-th-node" /><circle cx="110" cy="46" r="3.5" className="lx-th-node" /></svg>;
    case 'thales': return <svg {...c}><polygon points="80,10 30,78 130,78" className="lx-th-wire" fill="none" /><line x1="55" y1="44" x2="105" y2="44" className="lx-th-tangent" /></svg>;
    case 'similarity': return <svg {...c}><polygon points="30,78 70,78 50,40" className="lx-th-wire" fill="none" /><polygon points="80,78 140,78 110,20" className="lx-th-tangent" fill="none" /></svg>;
    case 'mitosis': return <svg {...c}><circle cx="46" cy="46" r="26" className="lx-th-glass" /><circle cx="118" cy="46" r="20" className="lx-th-glass" /><circle cx="118" cy="30" r="0" /><circle cx="40" cy="40" r="3" className="lx-th-node" /><circle cx="52" cy="52" r="3" className="lx-th-node" /><circle cx="110" cy="42" r="3" className="lx-th-node" /><circle cx="122" cy="54" r="3" className="lx-th-node" /></svg>;
    case 'enzyme': return <svg {...c}><path d="M 14 70 Q 80 4 146 70" className="lx-th-curve" fill="none" /><line x1="14" y1="78" x2="146" y2="78" className="lx-th-axis" /><circle cx="80" cy="18" r="5" className="lx-th-node" /></svg>;
    case 'genetics': return <svg {...c}><rect x="28" y="12" width="104" height="68" rx="8" className="lx-th-glass" /><line x1="80" y1="12" x2="80" y2="80" className="lx-th-axis" /><line x1="28" y1="46" x2="132" y2="46" className="lx-th-axis" /><circle cx="54" cy="29" r="6" className="lx-th-node" /><circle cx="106" cy="63" r="6" className="lx-th-node odd" /></svg>;
    case 'neuron': return <svg {...c}><path d="M 12 60 L 40 60 L 52 46 L 60 60 L 80 60 L 88 22 L 96 70 L 104 60 L 148 60" className="lx-th-curve" fill="none" /><line x1="12" y1="30" x2="148" y2="30" className="lx-th-tangent" /></svg>;
    default: return null;
  }
}
