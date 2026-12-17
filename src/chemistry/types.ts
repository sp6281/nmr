export type NucleusType = '1H' | '13C';
export type ExamBoard = 'AQA' | 'OCR A' | 'Edexcel';
export type SplittingName =
  | 'Singlet'
  | 'Doublet'
  | 'Triplet'
  | 'Quartet'
  | 'Quintet'
  | 'Sextet'
  | 'Septet'
  | 'Multiplet';

export interface AtomNode {
  id: string;
  element: 'C' | 'H' | 'O' | 'N' | 'Cl' | 'Br';
  x: number;
  y: number;
  /** Optional environment label for 1H (on H atoms) or 13C (on C atoms) */
  hEnvId?: string;
  cEnvId?: string;
}

export interface BondEdge {
  id: string;
  from: string;
  to: string;
  order: 1 | 2 | 3 | 'aromatic';
  label?: string;
}

export interface ProtonPeak {
  id: string;
  label: string; // e.g. 'A', 'B', 'C'
  color: string;
  chemicalShift: number; // ppm
  range: [number, number]; // A-Level data sheet range
  integration: number; // number of equivalent H atoms
  adjacentProtons: number; // n
  splitting: SplittingName;
  pascalRatio: number[]; // e.g. [1, 3, 3, 1]
  jCouplingHz?: number; // typical J in Hz (approx 7 Hz for alkyl)
  isBroad?: boolean; // e.g. -OH, -NH, -COOH
  disappearsWithD2O?: boolean;
  bondType: string; // e.g. 'H-C-O (Alcohol/Ether)'
  groupFormula: string; // e.g. '-CH₂-'
  atomIds: string[]; // H atoms in this environment
  bondIds: string[]; // Primary X-H bonds causing this peak
  deshieldingBondIds?: string[]; // Adjacent electronegative bond (e.g. C-O, C=O) causing downfield shift
  explanation: string;
  dataSheetCategory: string;
}

export interface CarbonPeak {
  id: string;
  label: string; // e.g. 'C1', 'C2' or 'A', 'B'
  color: string;
  chemicalShift: number; // ppm
  range: [number, number];
  carbonCount: number; // number of equivalent C atoms
  bondType: string; // e.g. 'C-O (Alcohols, ethers, esters)'
  groupFormula: string; // e.g. 'C=O'
  atomIds: string[]; // Equivalent C atoms
  bondIds: string[]; // Defining bonds attached to these carbons
  explanation: string;
  dataSheetCategory: string;
}

export interface MoleculeData {
  id: string;
  name: string;
  iupacName?: string;
  molecularFormula: string;
  condensedFormula: string;
  functionalGroup: string;
  difficulty: 'AS / Year 1' | 'A2 / Year 2';
  summary: string;
  symmetryNote: string;
  viewBox: { width: number; height: number };
  atoms: AtomNode[];
  bonds: BondEdge[];
  protonPeaks: ProtonPeak[];
  carbonPeaks: CarbonPeak[];
}

export interface DataSheetEntry {
  id: string;
  nucleus: NucleusType;
  bondEnvironment: string;
  structuralNotation: string;
  exampleGroup: string;
  ranges: Record<ExamBoard, [number, number]>;
  notes?: string;
  disappearsWithD2O?: boolean;
}

export type QuestionTopic = '1H NMR' | '13C NMR' | 'Splitting & Symmetry' | 'Theory & TMS / D2O';

export interface QuizQuestion {
  id: string;
  topic: QuestionTopic;
  difficulty: 'AS / Year 1' | 'A2 / Year 2';
  marks: number;
  title: string;
  prompt: string;
  moleculeId?: string;
  nucleus?: NucleusType;
  hideMoleculeName?: boolean;
  showMoleculeStructure?: boolean;
  highlightPeakId?: string;
  options: string[];
  correctIndex: number;
  hint: string;
  markScheme: string[];
  dataSheetRef: string;
}

export interface PredictedSpectrumResult {
  ok: true;
  formulaInput: string;
  molecularFormula: string;
  nameGuess: string;
  molecule: MoleculeData;
  warnings: string[];
}

export interface PredictedSpectrumError {
  ok: false;
  error: string;
  suggestion?: string;
}

export type PredictionOutput = PredictedSpectrumResult | PredictedSpectrumError;
