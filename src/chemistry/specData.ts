import { DataSheetEntry, ExamBoard, SplittingName } from './types';

export const ENV_COLORS = [
  '#1D4ED8', // A - Cobalt
  '#0D9488', // B - Teal
  '#D97706', // C - Amber
  '#DC2626', // D - Crimson
  '#7C3AED', // E - Violet
  '#059669', // F - Emerald
  '#0284C7', // G - Sky
  '#BE185D', // H - Rose
];

export const PASCAL_SPLITTING: Record<
  number,
  { name: SplittingName; ratio: number[]; peaks: number }
> = {
  0: { name: 'Singlet', ratio: [1], peaks: 1 },
  1: { name: 'Doublet', ratio: [1, 1], peaks: 2 },
  2: { name: 'Triplet', ratio: [1, 2, 1], peaks: 3 },
  3: { name: 'Quartet', ratio: [1, 3, 3, 1], peaks: 4 },
  4: { name: 'Quintet', ratio: [1, 4, 6, 4, 1], peaks: 5 },
  5: { name: 'Sextet', ratio: [1, 5, 10, 10, 5, 1], peaks: 6 },
  6: { name: 'Septet', ratio: [1, 6, 15, 20, 15, 6, 1], peaks: 7 },
};

export function getSplittingFromAdjacent(n: number): {
  name: SplittingName;
  ratio: number[];
} {
  if (n in PASCAL_SPLITTING) {
    const item = PASCAL_SPLITTING[n];
    return { name: item.name, ratio: item.ratio };
  }
  return { name: 'Multiplet', ratio: [1, 4, 8, 10, 8, 4, 1] };
}

export const EXAM_BOARD_META: Record<
  ExamBoard,
  { code: string; label: string; bookletTitle: string }
> = {
  AQA: {
    code: '7405',
    label: 'AQA A-Level (7405)',
    bookletTitle: 'AQA Chemistry Data Sheet (Table B & C)',
  },
  'OCR A': {
    code: 'H432',
    label: 'OCR A A-Level (H432)',
    bookletTitle: 'OCR Chemistry A Data Sheet (NMR Chemical Shifts)',
  },
  Edexcel: {
    code: '9CH0',
    label: 'Edexcel A-Level (9CH0)',
    bookletTitle: 'Pearson Edexcel Chemistry Data Booklet (NMR)',
  },
};

export const PROTON_DATA_SHEET: DataSheetEntry[] = [
  {
    id: 'h-tms',
    nucleus: '1H',
    bondEnvironment: 'TMS reference standard',
    structuralNotation: 'Si(CH₃)₄',
    exampleGroup: 'Reference peak',
    ranges: { AQA: [0.0, 0.0], 'OCR A': [0.0, 0.0], Edexcel: [0.0, 0.0] },
    notes: 'Calibration standard set to exactly 0.0 ppm.',
  },
  {
    id: 'h-ch3',
    nucleus: '1H',
    bondEnvironment: 'Alkyl methyl (R–CH₃)',
    structuralNotation: 'R–CH₃',
    exampleGroup: 'Alkanes, terminal methyl',
    ranges: { AQA: [0.7, 1.2], 'OCR A': [0.5, 2.0], Edexcel: [0.1, 1.9] },
    notes: 'Strongly shielded; furthest upfield (right).',
  },
  {
    id: 'h-ch2',
    nucleus: '1H',
    bondEnvironment: 'Alkyl methylene (R–CH₂–R)',
    structuralNotation: 'R–CH₂–R',
    exampleGroup: 'Chain CH₂ away from electronegative atoms',
    ranges: { AQA: [1.2, 1.4], 'OCR A': [0.5, 2.0], Edexcel: [0.1, 1.9] },
  },
  {
    id: 'h-ch',
    nucleus: '1H',
    bondEnvironment: 'Alkyl methine (R₃C–H)',
    structuralNotation: 'R₃C–H',
    exampleGroup: 'Branched alkane CH',
    ranges: { AQA: [1.4, 1.6], 'OCR A': [0.5, 2.0], Edexcel: [0.1, 1.9] },
  },
  {
    id: 'h-c-co',
    nucleus: '1H',
    bondEnvironment: 'Protons next to carbonyl (H–C–C=O)',
    structuralNotation: 'H–C–C=O',
    exampleGroup: 'Ketones, aldehydes, acids, esters (acyl side)',
    ranges: { AQA: [2.1, 2.6], 'OCR A': [2.0, 2.9], Edexcel: [1.8, 2.8] },
    notes: 'Deshielded by adjacent C=O group.',
  },
  {
    id: 'h-c-n',
    nucleus: '1H',
    bondEnvironment: 'Protons next to nitrogen (H–C–N)',
    structuralNotation: 'H–C–N',
    exampleGroup: 'Amines, amides',
    ranges: { AQA: [2.1, 3.0], 'OCR A': [2.0, 2.9], Edexcel: [2.0, 3.0] },
  },
  {
    id: 'h-c-ar',
    nucleus: '1H',
    bondEnvironment: 'Benzylic protons (Ar–CH₃ / H–C–Ar)',
    structuralNotation: 'H–C–Ar',
    exampleGroup: 'Methylbenzene side-chain',
    ranges: { AQA: [2.2, 3.0], 'OCR A': [2.0, 2.9], Edexcel: [1.8, 2.8] },
  },
  {
    id: 'h-c-o',
    nucleus: '1H',
    bondEnvironment: 'Protons next to oxygen (H–C–O)',
    structuralNotation: 'R–O–CH₂–R',
    exampleGroup: 'Alcohols, ethers',
    ranges: { AQA: [3.1, 3.9], 'OCR A': [3.0, 4.3], Edexcel: [3.0, 4.3] },
    notes: 'Strongly deshielded by electronegative oxygen.',
  },
  {
    id: 'h-c-o-ester',
    nucleus: '1H',
    bondEnvironment: 'Ester alkoxy protons (R–COO–CH₂–R)',
    structuralNotation: 'R–COO–CH₂–R',
    exampleGroup: 'Alcohol side of an ester',
    ranges: { AQA: [3.7, 4.1], 'OCR A': [3.0, 4.3], Edexcel: [3.5, 4.4] },
    notes: 'Key diagnostic for distinguishing ester isomers!',
  },
  {
    id: 'h-c-hal',
    nucleus: '1H',
    bondEnvironment: 'Protons next to halogen (H–C–Cl / Br)',
    structuralNotation: 'H–C–Cl / H–C–Br',
    exampleGroup: 'Halogenoalkanes',
    ranges: { AQA: [3.1, 4.2], 'OCR A': [3.0, 4.3], Edexcel: [2.8, 4.5] },
  },
  {
    id: 'h-oh-alc',
    nucleus: '1H',
    bondEnvironment: 'Alcohol hydroxyl (R–OH)',
    structuralNotation: 'R–OH',
    exampleGroup: 'Alcohols',
    ranges: { AQA: [0.5, 5.0], 'OCR A': [0.5, 5.5], Edexcel: [0.5, 5.5] },
    notes: 'Variable shift (H-bonding), usually singlet; disappears on D₂O shake.',
    disappearsWithD2O: true,
  },
  {
    id: 'h-nh-amine',
    nucleus: '1H',
    bondEnvironment: 'Amine protons (R–NH₂ / R₂NH)',
    structuralNotation: 'R–NH₂',
    exampleGroup: 'Primary/secondary amines',
    ranges: { AQA: [1.0, 5.0], 'OCR A': [0.5, 5.0], Edexcel: [0.5, 5.0] },
    notes: 'Variable shift, usually singlet; disappears on D₂O shake.',
    disappearsWithD2O: true,
  },
  {
    id: 'h-alkene',
    nucleus: '1H',
    bondEnvironment: 'Alkene protons (C=C–H)',
    structuralNotation: 'R₂C=CH–R',
    exampleGroup: 'Alkenes',
    ranges: { AQA: [4.5, 6.0], 'OCR A': [4.5, 6.2], Edexcel: [4.5, 6.0] },
  },
  {
    id: 'h-oh-phenol',
    nucleus: '1H',
    bondEnvironment: 'Phenol hydroxyl (Ar–OH)',
    structuralNotation: 'Ar–OH',
    exampleGroup: 'Phenols',
    ranges: { AQA: [4.5, 7.0], 'OCR A': [4.5, 7.0], Edexcel: [4.5, 7.0] },
    notes: 'Disappears on D₂O shake.',
    disappearsWithD2O: true,
  },
  {
    id: 'h-amide',
    nucleus: '1H',
    bondEnvironment: 'Amide protons (R–CONH₂)',
    structuralNotation: 'R–CONH₂',
    exampleGroup: 'Amides',
    ranges: { AQA: [5.0, 8.0], 'OCR A': [5.0, 9.0], Edexcel: [5.0, 8.5] },
    notes: 'Broad peak; disappears on D₂O shake.',
    disappearsWithD2O: true,
  },
  {
    id: 'h-aromatic',
    nucleus: '1H',
    bondEnvironment: 'Aromatic protons (Ar–H)',
    structuralNotation: 'C₆H₅–H',
    exampleGroup: 'Benzene ring protons',
    ranges: { AQA: [6.5, 8.0], 'OCR A': [6.2, 8.0], Edexcel: [6.5, 8.5] },
    notes: 'Deshielded by delocalised π-ring current.',
  },
  {
    id: 'h-cho',
    nucleus: '1H',
    bondEnvironment: 'Aldehyde proton (R–CHO)',
    structuralNotation: 'R–CHO',
    exampleGroup: 'Aldehydes',
    ranges: { AQA: [9.0, 10.0], 'OCR A': [9.0, 10.0], Edexcel: [9.0, 10.0] },
    notes: 'Strongly deshielded; does NOT disappear with D₂O.',
  },
  {
    id: 'h-cooh',
    nucleus: '1H',
    bondEnvironment: 'Carboxylic acid proton (R–COOH)',
    structuralNotation: 'R–COOH',
    exampleGroup: 'Carboxylic acids',
    ranges: { AQA: [10.0, 12.0], 'OCR A': [9.0, 12.0], Edexcel: [10.0, 12.0] },
    notes: 'Very far downfield singlet; disappears on D₂O shake.',
    disappearsWithD2O: true,
  },
];

export const CARBON_DATA_SHEET: DataSheetEntry[] = [
  {
    id: 'c-tms',
    nucleus: '13C',
    bondEnvironment: 'TMS reference standard',
    structuralNotation: 'Si(CH₃)₄',
    exampleGroup: 'Reference peak',
    ranges: { AQA: [0, 0], 'OCR A': [0, 0], Edexcel: [0, 0] },
  },
  {
    id: 'c-c',
    nucleus: '13C',
    bondEnvironment: 'Alkane carbon (C–C)',
    structuralNotation: 'C–C',
    exampleGroup: 'Alkyl chains',
    ranges: { AQA: [5, 40], 'OCR A': [0, 50], Edexcel: [5, 45] },
  },
  {
    id: 'c-co-alpha',
    nucleus: '13C',
    bondEnvironment: 'Carbon adjacent to carbonyl (C–C=O)',
    structuralNotation: 'C–C=O',
    exampleGroup: 'Ketones, aldehydes, acids, esters',
    ranges: { AQA: [20, 50], 'OCR A': [20, 50], Edexcel: [20, 50] },
  },
  {
    id: 'c-n',
    nucleus: '13C',
    bondEnvironment: 'Carbon bonded to nitrogen (C–N)',
    structuralNotation: 'C–N',
    exampleGroup: 'Amines, amides',
    ranges: { AQA: [30, 65], 'OCR A': [30, 65], Edexcel: [30, 65] },
  },
  {
    id: 'c-hal',
    nucleus: '13C',
    bondEnvironment: 'Carbon bonded to halogen (C–Cl / C–Br)',
    structuralNotation: 'C–Cl / C–Br',
    exampleGroup: 'Halogenoalkanes',
    ranges: { AQA: [10, 70], 'OCR A': [10, 70], Edexcel: [10, 70] },
  },
  {
    id: 'c-o',
    nucleus: '13C',
    bondEnvironment: 'Carbon single-bonded to oxygen (C–O)',
    structuralNotation: 'C–O',
    exampleGroup: 'Alcohols, ethers, esters (alkoxy C)',
    ranges: { AQA: [50, 90], 'OCR A': [50, 90], Edexcel: [50, 90] },
  },
  {
    id: 'c-cn',
    nucleus: '13C',
    bondEnvironment: 'Nitrile carbon (C≡N)',
    structuralNotation: 'C≡N',
    exampleGroup: 'Nitriles',
    ranges: { AQA: [110, 125], 'OCR A': [110, 125], Edexcel: [110, 125] },
  },
  {
    id: 'c-alkene',
    nucleus: '13C',
    bondEnvironment: 'Alkene carbon (C=C)',
    structuralNotation: 'C=C',
    exampleGroup: 'Alkenes',
    ranges: { AQA: [90, 150], 'OCR A': [90, 150], Edexcel: [90, 150] },
  },
  {
    id: 'c-aromatic',
    nucleus: '13C',
    bondEnvironment: 'Aromatic ring carbon (C in benzene)',
    structuralNotation: 'Ar–C',
    exampleGroup: 'Arenes, phenols',
    ranges: { AQA: [110, 160], 'OCR A': [110, 160], Edexcel: [110, 160] },
  },
  {
    id: 'c-acyl',
    nucleus: '13C',
    bondEnvironment: 'Acyl carbonyl (R–COOH, R–COOR, R–CONH₂)',
    structuralNotation: 'C=O (acid / ester / amide)',
    exampleGroup: 'Carboxylic acids, esters, amides',
    ranges: { AQA: [160, 185], 'OCR A': [160, 185], Edexcel: [160, 185] },
    notes: 'Lower shift than aldehydes/ketones due to lone-pair donation from O/N.',
  },
  {
    id: 'c-ketone-ald',
    nucleus: '13C',
    bondEnvironment: 'Aldehyde or ketone carbonyl (R–CHO, R–CO–R)',
    structuralNotation: 'C=O (aldehyde / ketone)',
    exampleGroup: 'Aldehydes and ketones',
    ranges: { AQA: [190, 220], 'OCR A': [190, 220], Edexcel: [190, 220] },
    notes: 'Furthest downfield region in A-Level 13C NMR.',
  },
];

export function formatFormulaSubscripts(formula: string): string {
  const subMap: Record<string, string> = {
    '0': '₀',
    '1': '₁',
    '2': '₂',
    '3': '₃',
    '4': '₄',
    '5': '₅',
    '6': '₆',
    '7': '₇',
    '8': '₈',
    '9': '₉',
  };
  return formula.replace(/([A-Za-z)\]])(\d+)/g, (_, prefix, digits: string) => {
    return (
      prefix +
      digits
        .split('')
        .map((d) => subMap[d] ?? d)
        .join('')
    );
  });
}
