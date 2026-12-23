export type DemoTag = string;
export type LessonItem={id:string;embeddedLab?:import('@/data/labCatalog').LabKey;tag:DemoTag;title:string;intuition:string;bookNote:string;question:string;answer:string;formula?:string;steps:string[]};
export type TextbookItem={id:string;tag:DemoTag;title:string;text:string;trap:string;links:string[]};
export type SolverItem={id:string;tag:DemoTag;title:string;prompt:string;options:string[];answer:number;proof:string;shortcut:string};
export type RubricItem={id:string;tag:DemoTag;title:string;prompt:string;keywords:string[];activity:string;formula?:string};
