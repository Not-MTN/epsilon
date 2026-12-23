'use client';
import type {LabKey} from '@/data/labCatalog';
import {LAB_COMPONENTS, labProps} from './LabRegistry';

/** Lesson embed: renders one catalog workspace inline (used from step 2 of a lesson onward). */
export default function LabSuite({lab = 'incline'}: {lab?: LabKey}) {
  const Lab = LAB_COMPONENTS[lab];
  return <div className="lab-embedded">
    <Lab {...labProps(lab)} />
  </div>;
}
