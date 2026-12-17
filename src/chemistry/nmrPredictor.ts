import {
  AtomNode,
  BondEdge,
  CarbonPeak,
  MoleculeData,
  PredictionOutput,
  ProtonPeak,
} from './types';
import { ENV_COLORS, getSplittingFromAdjacent } from './specData';

interface GraphAtom {
  id: string;
  element: 'C' | 'H' | 'O' | 'N' | 'Cl' | 'Br';
  isAromatic?: boolean;
  ringGroup?: number;
  ringIndex?: number; // 0..5 for benzene rings
  isCarbonyl?: boolean;
  isAldehydeH?: boolean;
  isAcidH?: boolean;
  isLabileH?: boolean;
  // Layout metadata
  x: number;
  y: number;
}

interface GraphBond {
  id: string;
  from: string;
  to: string;
  order: 1 | 2 | 3 | 'aromatic';
  label?: string;
}

interface SubgraphRef {
  entryId: string;
  exitId: string;
  atomIds: string[];
}

class MolecularGraphBuilder {
  atoms: GraphAtom[] = [];
  bonds: GraphBond[] = [];
  private atomCounter = 1;
  private bondCounter = 1;
  private ringCounter = 1;

  addAtom(
    element: GraphAtom['element'],
    opts: Partial<Omit<GraphAtom, 'id' | 'element'>> = {}
  ): GraphAtom {
    const id = `${element}${this.atomCounter++}`;
    const atom: GraphAtom = {
      id,
      element,
      x: opts.x ?? 0,
      y: opts.y ?? 0,
      ...opts,
    };
    this.atoms.push(atom);
    return atom;
  }

  addBond(
    from: string,
    to: string,
    order: GraphBond['order'] = 1,
    label?: string
  ): GraphBond {
    const id = `b${this.bondCounter++}`;
    const bond: GraphBond = { id, from, to, order, label };
    this.bonds.push(bond);
    return bond;
  }

  attachHydrogens(parentId: string, count: number, opts: Partial<GraphAtom> = {}): GraphAtom[] {
    const created: GraphAtom[] = [];
    for (let i = 0; i < count; i++) {
      const h = this.addAtom('H', opts);
      this.addBond(parentId, h.id, 1);
      created.push(h);
    }
    return created;
  }

  addBenzeneRing(substitutedPositions: number[]): SubgraphRef {
    const ringId = this.ringCounter++;
    const ringCarbons: GraphAtom[] = [];
    const createdIds: string[] = [];
    for (let i = 0; i < 6; i++) {
      const c = this.addAtom('C', { isAromatic: true, ringGroup: ringId, ringIndex: i });
      ringCarbons.push(c);
      createdIds.push(c.id);
    }
    for (let i = 0; i < 6; i++) {
      this.addBond(ringCarbons[i].id, ringCarbons[(i + 1) % 6].id, 'aromatic');
    }
    for (let i = 0; i < 6; i++) {
      if (!substitutedPositions.includes(i)) {
        const hs = this.attachHydrogens(ringCarbons[i].id, 1);
        createdIds.push(hs[0].id);
      }
    }
    const entryId = ringCarbons[substitutedPositions[0] ?? 0].id;
    const exitId =
      substitutedPositions.length > 1
        ? ringCarbons[substitutedPositions[1]].id
        : entryId;
    return { entryId, exitId, atomIds: createdIds };
  }
}

type Token =
  | { kind: 'bond'; order: 1 | 2 | 3 }
  | { kind: 'group'; raw: string }
  | { kind: 'branch'; inner: string; repeat: number };

function normalizeFormulaInput(raw: string): string {
  const subToAscii: Record<string, string> = {
    '₀': '0',
    '₁': '1',
    '₂': '2',
    '₃': '3',
    '₄': '4',
    '₅': '5',
    '₆': '6',
    '₇': '7',
    '₈': '8',
    '₉': '9',
  };
  return raw
    .trim()
    .replace(/[₀-₉]/g, (m) => subToAscii[m] ?? m)
    .replace(/[–—]/g, '-')
    .replace(/≡/g, '#')
    .replace(/\s+/g, '');
}

function tokenizeCondensed(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (ch === '-') {
      tokens.push({ kind: 'bond', order: 1 });
      i++;
      continue;
    }
    if (ch === '=') {
      tokens.push({ kind: 'bond', order: 2 });
      i++;
      continue;
    }
    if (ch === '#') {
      tokens.push({ kind: 'bond', order: 3 });
      i++;
      continue;
    }

    if (ch === '(') {
      let depth = 1;
      let j = i + 1;
      while (j < input.length && depth > 0) {
        if (input[j] === '(') depth++;
        else if (input[j] === ')') depth--;
        j++;
      }
      if (depth !== 0) {
        throw new Error('Unmatched opening parenthesis "(" in formula.');
      }
      const inner = input.slice(i + 1, j - 1);
      let numStr = '';
      while (j < input.length && /\d/.test(input[j])) {
        numStr += input[j];
        j++;
      }
      const repeat = numStr ? parseInt(numStr, 10) : 1;
      tokens.push({ kind: 'branch', inner, repeat });
      i = j;
      continue;
    }

    if (ch === ')') {
      throw new Error('Unexpected closing parenthesis ")" in formula.');
    }

    // Match longest functional / atomic group first
    const rest = input.slice(i);
    const patterns = [
      /^C6H6/,
      /^C6H5/,
      /^C6H4/,
      /^CONH2/,
      /^COOH/,
      /^CO2H/,
      /^COO/,
      /^CO2/,
      /^CHO(?!H)/,
      /^CO(?![a-zH])/,
      /^CN(?![a-z])/,
      /^NH2/,
      /^NH(?![0-9])/,
      /^OH/,
      /^CH3/,
      /^CH2/,
      /^CH(?![0-9a-z])/,
      /^Cl/,
      /^Br/,
      /^C(?![a-z])/,
      /^O(?![a-z])/,
      /^N(?![a-z])/,
      /^H(?![a-z])/,
    ];

    let matched = false;
    for (const pat of patterns) {
      const m = rest.match(pat);
      if (m) {
        tokens.push({ kind: 'group', raw: m[0] });
        i += m[0].length;
        matched = true;
        break;
      }
    }

    if (!matched) {
      throw new Error(`Unrecognised group near "${rest.slice(0, 6)}".`);
    }
  }

  return tokens;
}

function buildGroup(builder: MolecularGraphBuilder, raw: string, isStart: boolean, isEnd: boolean): SubgraphRef {
  switch (raw) {
    case 'C6H6':
      return builder.addBenzeneRing([]);
    case 'C6H5':
      return builder.addBenzeneRing([0]);
    case 'C6H4':
      return builder.addBenzeneRing([0, 3]);
    case 'COOH':
    case 'CO2H': {
      const c = builder.addAtom('C', { isCarbonyl: true });
      const oDbl = builder.addAtom('O');
      const oOh = builder.addAtom('O');
      const h = builder.addAtom('H', { isLabileH: true, isAcidH: true });
      builder.addBond(c.id, oDbl.id, 2, 'C=O');
      builder.addBond(c.id, oOh.id, 1, 'C–O');
      builder.addBond(oOh.id, h.id, 1, 'O–H');
      return { entryId: c.id, exitId: c.id, atomIds: [c.id, oDbl.id, oOh.id, h.id] };
    }
    case 'COO':
    case 'CO2': {
      const c = builder.addAtom('C', { isCarbonyl: true });
      const oDbl = builder.addAtom('O');
      const oSingle = builder.addAtom('O');
      builder.addBond(c.id, oDbl.id, 2, 'C=O');
      builder.addBond(c.id, oSingle.id, 1, 'C–O');
      return { entryId: c.id, exitId: oSingle.id, atomIds: [c.id, oDbl.id, oSingle.id] };
    }
    case 'CHO': {
      const c = builder.addAtom('C', { isCarbonyl: true });
      const oDbl = builder.addAtom('O');
      const h = builder.addAtom('H', { isAldehydeH: true });
      builder.addBond(c.id, oDbl.id, 2, 'C=O');
      builder.addBond(c.id, h.id, 1, 'C–H (aldehyde)');
      return { entryId: c.id, exitId: c.id, atomIds: [c.id, oDbl.id, h.id] };
    }
    case 'CONH2': {
      const c = builder.addAtom('C', { isCarbonyl: true });
      const oDbl = builder.addAtom('O');
      const n = builder.addAtom('N');
      const hs = builder.attachHydrogens(n.id, 2, { isLabileH: true });
      builder.addBond(c.id, oDbl.id, 2, 'C=O');
      builder.addBond(c.id, n.id, 1, 'C–N');
      return { entryId: c.id, exitId: n.id, atomIds: [c.id, oDbl.id, n.id, ...hs.map((x) => x.id)] };
    }
    case 'CO': {
      const c = builder.addAtom('C', { isCarbonyl: true });
      const oDbl = builder.addAtom('O');
      builder.addBond(c.id, oDbl.id, 2, 'C=O');
      return { entryId: c.id, exitId: c.id, atomIds: [c.id, oDbl.id] };
    }
    case 'CN': {
      const c = builder.addAtom('C');
      const n = builder.addAtom('N');
      builder.addBond(c.id, n.id, 3, 'C≡N');
      return { entryId: c.id, exitId: c.id, atomIds: [c.id, n.id] };
    }
    case 'OH': {
      const o = builder.addAtom('O');
      const hs = builder.attachHydrogens(o.id, 1, { isLabileH: true });
      return { entryId: o.id, exitId: o.id, atomIds: [o.id, hs[0].id] };
    }
    case 'NH2': {
      const n = builder.addAtom('N');
      const hs = builder.attachHydrogens(n.id, 2, { isLabileH: true });
      return { entryId: n.id, exitId: n.id, atomIds: [n.id, ...hs.map((x) => x.id)] };
    }
    case 'NH': {
      const n = builder.addAtom('N');
      const hs = builder.attachHydrogens(n.id, 1, { isLabileH: true });
      return { entryId: n.id, exitId: n.id, atomIds: [n.id, hs[0].id] };
    }
    case 'CH3': {
      const c = builder.addAtom('C');
      const hs = builder.attachHydrogens(c.id, 3);
      return { entryId: c.id, exitId: c.id, atomIds: [c.id, ...hs.map((x) => x.id)] };
    }
    case 'CH2': {
      const c = builder.addAtom('C');
      const hs = builder.attachHydrogens(c.id, 2);
      return { entryId: c.id, exitId: c.id, atomIds: [c.id, ...hs.map((x) => x.id)] };
    }
    case 'CH': {
      const c = builder.addAtom('C');
      const hs = builder.attachHydrogens(c.id, 1);
      return { entryId: c.id, exitId: c.id, atomIds: [c.id, hs[0].id] };
    }
    case 'C': {
      const c = builder.addAtom('C');
      return { entryId: c.id, exitId: c.id, atomIds: [c.id] };
    }
    case 'O': {
      const o = builder.addAtom('O');
      return { entryId: o.id, exitId: o.id, atomIds: [o.id] };
    }
    case 'N': {
      const n = builder.addAtom('N');
      return { entryId: n.id, exitId: n.id, atomIds: [n.id] };
    }
    case 'Cl': {
      const cl = builder.addAtom('Cl');
      return { entryId: cl.id, exitId: cl.id, atomIds: [cl.id] };
    }
    case 'Br': {
      const br = builder.addAtom('Br');
      return { entryId: br.id, exitId: br.id, atomIds: [br.id] };
    }
    case 'H': {
      // Leading H like HCOOH, HCHO, HCOOCH3
      const h = builder.addAtom('H', { isAldehydeH: isStart && !isEnd });
      return { entryId: h.id, exitId: h.id, atomIds: [h.id] };
    }
    default:
      throw new Error(`Unsupported group "${raw}".`);
  }
}

function parseTokensIntoGraph(builder: MolecularGraphBuilder, tokens: Token[]): SubgraphRef {
  if (tokens.length === 0) {
    throw new Error('Empty structural formula.');
  }

  let firstRef: SubgraphRef | null = null;
  let currentExit: string | null = null;
  let pendingBondOrder: 1 | 2 | 3 = 1;
  const pendingPrefixBranches: { inner: string; repeat: number }[] = [];
  const allAtomIds: string[] = [];

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];

    if (tok.kind === 'bond') {
      pendingBondOrder = tok.order;
      continue;
    }

    if (tok.kind === 'branch') {
      if (currentExit === null) {
        // Leading branch e.g. (CH3)2CHOH or (CH3)3COH -> attaches to NEXT main-chain atom
        pendingPrefixBranches.push({ inner: tok.inner, repeat: tok.repeat });
      } else {
        // Postfix branch e.g. CH3CH(OH)CH3 or CH3C(CH3)2OH -> attaches to currentExit
        for (let r = 0; r < tok.repeat; r++) {
          const branchTokens = tokenizeCondensed(tok.inner);
          const branchRef = parseTokensIntoGraph(builder, branchTokens);
          builder.addBond(currentExit, branchRef.entryId, 1);
          allAtomIds.push(...branchRef.atomIds);
        }
      }
      continue;
    }

    // Group token
    const ref = buildGroup(builder, tok.raw, idx === 0, idx === tokens.length - 1);
    allAtomIds.push(...ref.atomIds);

    if (pendingPrefixBranches.length > 0) {
      for (const pb of pendingPrefixBranches) {
        for (let r = 0; r < pb.repeat; r++) {
          const branchTokens = tokenizeCondensed(pb.inner);
          const branchRef = parseTokensIntoGraph(builder, branchTokens);
          builder.addBond(ref.entryId, branchRef.entryId, 1);
          allAtomIds.push(...branchRef.atomIds);
        }
      }
      pendingPrefixBranches.length = 0;
    }

    if (currentExit !== null) {
      // Special check: if previous atom was a standalone H (e.g. HCOOH or HCOOCH3), connect directly
      builder.addBond(currentExit, ref.entryId, pendingBondOrder);
    } else {
      firstRef = ref;
    }

    currentExit = ref.exitId;
    pendingBondOrder = 1;
  }

  if (!firstRef || !currentExit) {
    throw new Error('Could not find a valid carbon or functional backbone.');
  }

  return {
    entryId: firstRef.entryId,
    exitId: currentExit,
    atomIds: allAtomIds,
  };
}

function getNeighbors(
  atomId: string,
  atomsById: Map<string, GraphAtom>,
  bonds: GraphBond[]
): Array<{ atom: GraphAtom; bond: GraphBond }> {
  const result: Array<{ atom: GraphAtom; bond: GraphBond }> = [];
  for (const b of bonds) {
    if (b.from === atomId) {
      const other = atomsById.get(b.to);
      if (other) result.push({ atom: other, bond: b });
    } else if (b.to === atomId) {
      const other = atomsById.get(b.from);
      if (other) result.push({ atom: other, bond: b });
    }
  }
  return result;
}

/**
 * Weisfeiler-Lehman iterative graph signature for detecting exact symmetry equivalence.
 */
function computeSymmetryClasses(
  atoms: GraphAtom[],
  bonds: GraphBond[]
): Map<string, string> {
  const atomsById = new Map(atoms.map((a) => [a.id, a]));
  let labels = new Map<string, string>();

  for (const a of atoms) {
    const neighs = getNeighbors(a.id, atomsById, bonds);
    const hCount = neighs.filter((n) => n.atom.element === 'H').length;
    labels.set(
      a.id,
      `${a.element}|ar:${a.isAromatic ? 1 : 0}|co:${a.isCarbonyl ? 1 : 0}|h:${hCount}|deg:${neighs.length}`
    );
  }

  for (let round = 0; round < 6; round++) {
    const nextLabels = new Map<string, string>();
    for (const a of atoms) {
      const neighs = getNeighbors(a.id, atomsById, bonds);
      const multiset = neighs
        .map((n) => `${n.bond.order}:${labels.get(n.atom.id)}`)
        .sort()
        .join(',');
      nextLabels.set(a.id, `${labels.get(a.id)}[${multiset}]`);
    }
    // Compress labels to short canonical IDs per round to keep strings compact
    const uniqueSorted = Array.from(new Set(nextLabels.values())).sort();
    const idMap = new Map(uniqueSorted.map((s, idx) => [s, `S${idx}`]));
    labels = new Map(
      Array.from(nextLabels.entries()).map(([aid, sig]) => [aid, idMap.get(sig)!])
    );
  }

  return labels;
}

function classifyCarbon(
  c: GraphAtom,
  atomsById: Map<string, GraphAtom>,
  bonds: GraphBond[]
): {
  shift: number;
  range: [number, number];
  bondType: string;
  groupFormula: string;
  dataSheetCategory: string;
  explanation: string;
} {
  const neighs = getNeighbors(c.id, atomsById, bonds);
  const hCount = neighs.filter((n) => n.atom.element === 'H').length;
  const doubleO = neighs.find((n) => n.atom.element === 'O' && n.bond.order === 2);
  const singleO = neighs.find((n) => n.atom.element === 'O' && n.bond.order === 1);
  const tripleN = neighs.find((n) => n.atom.element === 'N' && n.bond.order === 3);
  const singleN = neighs.find((n) => n.atom.element === 'N' && n.bond.order === 1);
  const halogen = neighs.find(
    (n) => (n.atom.element === 'Cl' || n.atom.element === 'Br') && n.bond.order === 1
  );
  const doubleC = neighs.find((n) => n.atom.element === 'C' && n.bond.order === 2);
  const adjCarbonyl = neighs.find(
    (n) => n.atom.element === 'C' && n.atom.isCarbonyl
  );

  // 1. Carbonyl carbons (C=O)
  if (doubleO) {
    if (singleO) {
      const oNeighs = getNeighbors(singleO.atom.id, atomsById, bonds);
      const isAcid = oNeighs.some((n) => n.atom.element === 'H');
      return {
        shift: isAcid ? 179 : 172,
        range: [160, 185],
        bondType: isAcid ? 'C=O (Carboxylic acid)' : 'C=O (Ester)',
        groupFormula: isAcid ? '–COOH' : '–C(=O)O–',
        dataSheetCategory: 'R–COOH / R–COOR C=O (160–185 ppm)',
        explanation: isAcid
          ? 'Carboxylic acid carbonyl carbon resonates in the 160–185 ppm acyl region.'
          : 'Ester carbonyl carbon resonates in the 160–185 ppm acyl region (lower than ketones/aldehydes).',
      };
    }
    if (singleN) {
      return {
        shift: 174,
        range: [160, 185],
        bondType: 'C=O (Amide)',
        groupFormula: '–CONH₂',
        dataSheetCategory: 'R–CONH₂ C=O (160–185 ppm)',
        explanation: 'Amide carbonyl carbon resonates in the 160–185 ppm acyl region.',
      };
    }
    if (hCount >= 1) {
      return {
        shift: 202,
        range: [190, 220],
        bondType: 'C=O (Aldehyde)',
        groupFormula: '–CHO',
        dataSheetCategory: 'R–CHO C=O (190–220 ppm)',
        explanation: 'Aldehyde carbonyl carbon is strongly deshielded in the 190–220 ppm region.',
      };
    }
    return {
      shift: 207,
      range: [190, 220],
      bondType: 'C=O (Ketone)',
      groupFormula: '–C(=O)–',
      dataSheetCategory: 'R–CO–R C=O (190–220 ppm)',
      explanation: 'Ketone carbonyl carbon is strongly deshielded in the 190–220 ppm region.',
    };
  }

  // 2. Nitrile C≡N
  if (tripleN) {
    return {
      shift: 118,
      range: [110, 125],
      bondType: 'C≡N (Nitrile)',
      groupFormula: '–C≡N',
      dataSheetCategory: 'C≡N (110–125 ppm)',
      explanation: 'Nitrile carbon resonates cleanly in the 110–125 ppm region.',
    };
  }

  // 3. Aromatic ring carbon
  if (c.isAromatic) {
    const nonRingSubstit = neighs.find((n) => !n.atom.isAromatic && n.atom.element !== 'H');
    let shift = 128;
    if (nonRingSubstit) {
      if (nonRingSubstit.atom.element === 'O') shift = 155;
      else if (nonRingSubstit.atom.element === 'N') shift = 147;
      else shift = 137;
    } else {
      // Slight distinction by distance from substituted ring carbon
      const adjSub = neighs.some(
        (n) =>
          n.atom.isAromatic &&
          getNeighbors(n.atom.id, atomsById, bonds).some(
            (nn) => !nn.atom.isAromatic && nn.atom.element !== 'H'
          )
      );
      shift = adjSub ? 129 : 127;
    }
    return {
      shift,
      range: [110, 160],
      bondType: nonRingSubstit ? 'Aromatic C (Substituted)' : 'Aromatic C–H',
      groupFormula: nonRingSubstit ? 'Ar–C(R)' : 'Ar–CH',
      dataSheetCategory: 'Aromatic C (110–160 ppm)',
      explanation: 'Delocalised benzene ring carbon resonates in the 110–160 ppm aromatic region.',
    };
  }

  // 4. Alkene carbon C=C
  if (doubleC) {
    const shift = hCount === 2 ? 115 : hCount === 1 ? 132 : 140;
    return {
      shift,
      range: [90, 150],
      bondType: 'C=C (Alkene)',
      groupFormula: hCount === 2 ? 'CH₂=' : hCount === 1 ? '=CH–' : '=C<',
      dataSheetCategory: 'C=C (90–150 ppm)',
      explanation: 'sp² alkene carbon falls in the 90–150 ppm C=C region.',
    };
  }

  // 5. Carbon single-bonded to O (C-O)
  if (singleO) {
    const oNeighs = getNeighbors(singleO.atom.id, atomsById, bonds);
    const isEsterAlkoxy = oNeighs.some((n) => n.atom.id !== c.id && n.atom.isCarbonyl);
    const shift = isEsterAlkoxy
      ? hCount === 3
        ? 52
        : hCount === 2
        ? 61
        : 68
      : hCount === 3
      ? 50
      : hCount === 2
      ? 60
      : hCount === 1
      ? 65
      : 70;
    return {
      shift,
      range: [50, 90],
      bondType: isEsterAlkoxy ? 'C–O (Ester alkoxy)' : 'C–O (Alcohol / ether)',
      groupFormula: hCount === 3 ? '–O–CH₃' : hCount === 2 ? '–O–CH₂–' : hCount === 1 ? '–O–CH<' : '–O–C<',
      dataSheetCategory: 'C–O (50–90 ppm)',
      explanation:
        'Direct C–O bond to electronegative oxygen deshields this carbon into the 50–90 ppm region.',
    };
  }

  // 6. Carbon bonded to halogen
  if (halogen) {
    const isBr = halogen.atom.element === 'Br';
    const shift = isBr ? (hCount === 3 ? 12 : hCount === 2 ? 34 : 45) : hCount === 3 ? 26 : hCount === 2 ? 45 : 54;
    return {
      shift,
      range: [10, 70],
      bondType: `C–${halogen.atom.element} (Halogenoalkane)`,
      groupFormula: hCount === 2 ? `–CH₂–${halogen.atom.element}` : `–CH–${halogen.atom.element}`,
      dataSheetCategory: `C–${halogen.atom.element} (10–70 ppm)`,
      explanation: `Carbon directly bonded to electronegative ${halogen.atom.element} resonates in the 10–70 ppm region.`,
    };
  }

  // 7. Carbon bonded to N
  if (singleN) {
    const shift = hCount === 3 ? 30 : hCount === 2 ? 38 : 48;
    return {
      shift,
      range: [30, 65],
      bondType: 'C–N (Amine)',
      groupFormula: hCount === 3 ? 'CH₃–N' : '–CH₂–N',
      dataSheetCategory: 'C–N (30–65 ppm)',
      explanation: 'Direct C–N bond shifts this carbon into the 30–65 ppm amine region.',
    };
  }

  // 8. Alpha carbon adjacent to C=O
  if (adjCarbonyl) {
    const shift = hCount === 3 ? 25 : hCount === 2 ? 32 : 38;
    return {
      shift,
      range: [20, 50],
      bondType: 'C–C=O (Alpha carbon)',
      groupFormula: hCount === 3 ? 'CH₃–C(=O)' : hCount === 2 ? '–CH₂–C(=O)' : '>CH–C(=O)',
      dataSheetCategory: 'C–C=O (20–50 ppm)',
      explanation: 'Carbon adjacent to a carbonyl C=O group resonates in the 20–50 ppm region.',
    };
  }

  // 9. Standard alkane C-C
  const shift = hCount === 3 ? 15 : hCount === 2 ? 24 : hCount === 1 ? 30 : 34;
  return {
    shift,
    range: [5, 40],
    bondType: 'C–C (Alkane)',
    groupFormula: hCount === 3 ? 'CH₃–' : hCount === 2 ? '–CH₂–' : hCount === 1 ? '>CH–' : '>C<',
    dataSheetCategory: 'C–C (5–40 ppm)',
    explanation: 'Saturated alkyl carbon away from strongly electronegative atoms (5–40 ppm).',
  };
}

function classifyProton(
  h: GraphAtom,
  parent: GraphAtom,
  atomsById: Map<string, GraphAtom>,
  bonds: GraphBond[]
): {
  shift: number;
  range: [number, number];
  bondType: string;
  groupFormula: string;
  dataSheetCategory: string;
  explanation: string;
  isBroad: boolean;
  disappearsWithD2O: boolean;
  deshieldingBondIds: string[];
  allowSplitting: boolean;
} {
  const parentNeighs = getNeighbors(parent.id, atomsById, bonds);

  // 1. O-H protons
  if (parent.element === 'O') {
    const attachedC = parentNeighs.find((n) => n.atom.element === 'C');
    if (attachedC?.atom.isCarbonyl) {
      return {
        shift: 11.4,
        range: [10.0, 12.0],
        bondType: 'R–COOH (Carboxylic acid O–H)',
        groupFormula: '–COOH',
        dataSheetCategory: 'R–COOH (10.0–12.0 ppm)',
        explanation:
          'Strongly deshielded acidic O–H proton at ~11.4 ppm. Appears as a broad singlet and disappears on shaking with D₂O.',
        isBroad: true,
        disappearsWithD2O: true,
        deshieldingBondIds: [attachedC.bond.id],
        allowSplitting: false,
      };
    }
    if (attachedC?.atom.isAromatic) {
      return {
        shift: 5.5,
        range: [4.5, 7.0],
        bondType: 'Ar–OH (Phenol O–H)',
        groupFormula: 'Ar–OH',
        dataSheetCategory: 'Ar–OH (4.5–7.0 ppm)',
        explanation:
          'Phenolic O–H proton deshielded by the benzene ring. Broad singlet that disappears on D₂O shake.',
        isBroad: true,
        disappearsWithD2O: true,
        deshieldingBondIds: [attachedC.bond.id],
        allowSplitting: false,
      };
    }
    return {
      shift: 2.5,
      range: [0.5, 5.0],
      bondType: 'R–OH (Alcohol O–H)',
      groupFormula: '–OH',
      dataSheetCategory: 'R–OH (0.5–5.0 ppm)',
      explanation:
        'Alcohol O–H proton appears as a variable broad singlet (0.5–5.0 ppm) and disappears when shaken with D₂O.',
      isBroad: true,
      disappearsWithD2O: true,
      deshieldingBondIds: [],
      allowSplitting: false,
    };
  }

  // 2. N-H protons
  if (parent.element === 'N') {
    const attachedC = parentNeighs.find((n) => n.atom.element === 'C');
    if (attachedC?.atom.isCarbonyl) {
      return {
        shift: 6.3,
        range: [5.0, 8.0],
        bondType: 'R–CONH₂ (Amide N–H)',
        groupFormula: '–CONH₂',
        dataSheetCategory: 'R–CONH₂ (5.0–8.0 ppm)',
        explanation:
          'Amide N–H protons are deshielded into 5.0–8.0 ppm and disappear when shaken with D₂O.',
        isBroad: true,
        disappearsWithD2O: true,
        deshieldingBondIds: [attachedC.bond.id],
        allowSplitting: false,
      };
    }
    return {
      shift: 1.8,
      range: [1.0, 5.0],
      bondType: 'R–NH₂ / R₂NH (Amine N–H)',
      groupFormula: parentNeighs.filter((n) => n.atom.element === 'H').length === 2 ? '–NH₂' : '–NH–',
      dataSheetCategory: 'R–NH₂ (1.0–5.0 ppm)',
      explanation:
        'Amine N–H protons appear as a variable broad singlet (1.0–5.0 ppm) and disappear on D₂O shake.',
      isBroad: true,
      disappearsWithD2O: true,
      deshieldingBondIds: [],
      allowSplitting: false,
    };
  }

  // 3. C-H protons
  const hOnParent = parentNeighs.filter((n) => n.atom.element === 'H').length;
  const doubleO = parentNeighs.find((n) => n.atom.element === 'O' && n.bond.order === 2);
  const singleO = parentNeighs.find((n) => n.atom.element === 'O' && n.bond.order === 1);
  const singleN = parentNeighs.find((n) => n.atom.element === 'N' && n.bond.order === 1);
  const halogen = parentNeighs.find(
    (n) => (n.atom.element === 'Cl' || n.atom.element === 'Br') && n.bond.order === 1
  );
  const doubleC = parentNeighs.find((n) => n.atom.element === 'C' && n.bond.order === 2);
  const adjCarbonyl = parentNeighs.find((n) => n.atom.element === 'C' && n.atom.isCarbonyl);
  const adjAromatic = parentNeighs.find((n) => n.atom.element === 'C' && n.atom.isAromatic);

  // Aldehyde or methanoate H-C(=O)
  if (doubleO) {
    if (singleO) {
      // Methanoate / methanoic acid H-COO-
      return {
        shift: 8.1,
        range: [8.0, 8.5],
        bondType: 'H–COO– (Methanoate / Formate)',
        groupFormula: 'H–C(=O)O–',
        dataSheetCategory: 'H–COO– (~8.1 ppm)',
        explanation:
          'Proton bonded directly to a methanoate carbonyl carbon is strongly deshielded to ~8.1 ppm (singlet).',
        isBroad: false,
        disappearsWithD2O: false,
        deshieldingBondIds: [doubleO.bond.id, singleO.bond.id],
        allowSplitting: false,
      };
    }
    return {
      shift: 9.75,
      range: [9.0, 10.0],
      bondType: 'R–CHO (Aldehyde C–H)',
      groupFormula: '–CHO',
      dataSheetCategory: 'R–CHO (9.0–10.0 ppm)',
      explanation:
        'Aldehyde C–H proton is strongly deshielded to 9.0–10.0 ppm. Does NOT disappear on D₂O shake.',
      isBroad: false,
      disappearsWithD2O: false,
      deshieldingBondIds: [doubleO.bond.id],
      allowSplitting: false,
    };
  }

  // Aromatic ring C-H
  if (parent.isAromatic) {
    // Slightly vary shift if ortho to a carbonyl/oxygen substituent
    const ringNeighs = parentNeighs.filter((n) => n.atom.isAromatic);
    const orthoToEwg = ringNeighs.some((rn) =>
      getNeighbors(rn.atom.id, atomsById, bonds).some((x) => x.atom.isCarbonyl)
    );
    const orthoToEdg = ringNeighs.some((rn) =>
      getNeighbors(rn.atom.id, atomsById, bonds).some(
        (x) => x.atom.element === 'O' || x.atom.element === 'N'
      )
    );
    const shift = orthoToEwg ? 7.9 : orthoToEdg ? 6.85 : 7.25;
    return {
      shift,
      range: [6.5, 8.0],
      bondType: 'Ar–H (Aromatic ring C–H)',
      groupFormula: 'Ar–H',
      dataSheetCategory: 'Ar–H (6.5–8.0 ppm)',
      explanation:
        'Benzene ring proton deshielded into the 6.5–8.0 ppm region by the delocalised π-electron ring current.',
      isBroad: false,
      disappearsWithD2O: false,
      deshieldingBondIds: [],
      allowSplitting: true,
    };
  }

  // Alkene C=C-H
  if (doubleC) {
    const shift = hOnParent === 2 ? 5.05 : 5.75;
    return {
      shift,
      range: [4.5, 6.0],
      bondType: 'C=C–H (Alkene)',
      groupFormula: hOnParent === 2 ? 'CH₂=' : '=CH–',
      dataSheetCategory: 'C=C–H (4.5–6.0 ppm)',
      explanation:
        'Proton attached directly to an alkene C=C carbon resonates in the 4.5–6.0 ppm region.',
      isBroad: false,
      disappearsWithD2O: false,
      deshieldingBondIds: [doubleC.bond.id],
      allowSplitting: true,
    };
  }

  // H-C-O (Alcohol, ether, ester alkoxy)
  if (singleO) {
    const oNeighs = getNeighbors(singleO.atom.id, atomsById, bonds);
    const isEsterAlkoxy = oNeighs.some((n) => n.atom.id !== parent.id && n.atom.isCarbonyl);
    if (isEsterAlkoxy) {
      const shift = hOnParent === 3 ? 3.7 : hOnParent === 2 ? 4.1 : 4.9;
      return {
        shift,
        range: [3.7, 4.1],
        bondType: 'R–COO–CH– (Ester alkoxy)',
        groupFormula: hOnParent === 3 ? '–O–CH₃' : hOnParent === 2 ? '–O–CH₂–' : '–O–CH<',
        dataSheetCategory: 'R–COO–CH₂–R (3.7–4.1 ppm)',
        explanation:
          'Directly on the ester alkoxy carbon (–C(=O)O–C–H); strongly deshielded into 3.7–4.1 ppm.',
        isBroad: false,
        disappearsWithD2O: false,
        deshieldingBondIds: [singleO.bond.id],
        allowSplitting: true,
      };
    }
    const shift = hOnParent === 3 ? 3.35 : hOnParent === 2 ? 3.6 : 3.95;
    return {
      shift,
      range: [3.1, 3.9],
      bondType: 'H–C–O (Alcohol / ether)',
      groupFormula: hOnParent === 3 ? '–O–CH₃' : hOnParent === 2 ? '–O–CH₂–' : '–CH(OH)–',
      dataSheetCategory: 'R–O–CH₂–R (3.1–3.9 ppm)',
      explanation:
        'Electronegative oxygen attached to this carbon withdraws electron density, shifting these protons to 3.1–3.9 ppm.',
      isBroad: false,
      disappearsWithD2O: false,
      deshieldingBondIds: [singleO.bond.id],
      allowSplitting: true,
    };
  }

  // H-C-Halogen
  if (halogen) {
    const shift = hOnParent === 3 ? 3.05 : hOnParent === 2 ? 3.5 : 4.15;
    return {
      shift,
      range: [3.1, 4.2],
      bondType: `H–C–${halogen.atom.element} (Halogenoalkane)`,
      groupFormula:
        hOnParent === 3
          ? `CH₃–${halogen.atom.element}`
          : hOnParent === 2
          ? `–CH₂–${halogen.atom.element}`
          : `>CH–${halogen.atom.element}`,
      dataSheetCategory: `H–C–${halogen.atom.element} (3.1–4.2 ppm)`,
      explanation: `Inductive withdrawal by ${halogen.atom.element} shifts these C–H protons into 3.1–4.2 ppm.`,
      isBroad: false,
      disappearsWithD2O: false,
      deshieldingBondIds: [halogen.bond.id],
      allowSplitting: true,
    };
  }

  // H-C-N (Amine)
  if (singleN) {
    const shift = hOnParent === 3 ? 2.45 : hOnParent === 2 ? 2.75 : 3.0;
    return {
      shift,
      range: [2.1, 3.0],
      bondType: 'H–C–N (Amine)',
      groupFormula: hOnParent === 3 ? 'CH₃–N' : hOnParent === 2 ? '–CH₂–N' : '>CH–N',
      dataSheetCategory: 'H–C–N (2.1–3.0 ppm)',
      explanation: 'Nitrogen deshields adjacent C–H protons into the 2.1–3.0 ppm region.',
      isBroad: false,
      disappearsWithD2O: false,
      deshieldingBondIds: [singleN.bond.id],
      allowSplitting: true,
    };
  }

  // H-C-C=O (Alpha to carbonyl)
  if (adjCarbonyl) {
    const shift = hOnParent === 3 ? 2.15 : hOnParent === 2 ? 2.38 : 2.6;
    const carbonylBond = getNeighbors(adjCarbonyl.atom.id, atomsById, bonds).find(
      (n) => n.atom.element === 'O' && n.bond.order === 2
    );
    return {
      shift,
      range: [2.1, 2.6],
      bondType: 'H–C–C=O (Next to carbonyl)',
      groupFormula: hOnParent === 3 ? 'CH₃–C(=O)' : hOnParent === 2 ? '–CH₂–C(=O)' : '>CH–C(=O)',
      dataSheetCategory: 'H–C–C=O (2.1–2.6 ppm)',
      explanation:
        'Adjacent C=O carbonyl group deshields these protons into the 2.1–2.6 ppm region.',
      isBroad: false,
      disappearsWithD2O: false,
      deshieldingBondIds: carbonylBond ? [carbonylBond.bond.id] : [adjCarbonyl.bond.id],
      allowSplitting: true,
    };
  }

  // H-C-Ar (Benzylic)
  if (adjAromatic) {
    const shift = hOnParent === 3 ? 2.35 : 2.65;
    return {
      shift,
      range: [2.2, 3.0],
      bondType: 'H–C–Ar (Benzylic)',
      groupFormula: hOnParent === 3 ? 'Ar–CH₃' : 'Ar–CH₂–',
      dataSheetCategory: 'Ar–CH₃ (2.2–3.0 ppm)',
      explanation: 'Adjacent benzene ring deshields benzylic protons into 2.2–3.0 ppm.',
      isBroad: false,
      disappearsWithD2O: false,
      deshieldingBondIds: [adjAromatic.bond.id],
      allowSplitting: true,
    };
  }

  // Standard alkyl C-H
  if (hOnParent === 3) {
    return {
      shift: 1.05,
      range: [0.7, 1.2],
      bondType: 'R–CH₃ (Alkyl methyl)',
      groupFormula: '–CH₃',
      dataSheetCategory: 'R–CH₃ (0.7–1.2 ppm)',
      explanation: 'Shielded terminal methyl protons in the 0.7–1.2 ppm alkyl region.',
      isBroad: false,
      disappearsWithD2O: false,
      deshieldingBondIds: [],
      allowSplitting: true,
    };
  }
  if (hOnParent === 2) {
    return {
      shift: 1.35,
      range: [1.2, 1.4],
      bondType: 'R–CH₂–R (Alkyl methylene)',
      groupFormula: '–CH₂–',
      dataSheetCategory: 'R–CH₂–R (1.2–1.4 ppm)',
      explanation: 'Saturated –CH₂– protons in the 1.2–1.4 ppm alkyl region.',
      isBroad: false,
      disappearsWithD2O: false,
      deshieldingBondIds: [],
      allowSplitting: true,
    };
  }
  return {
    shift: 1.55,
    range: [1.4, 1.6],
    bondType: 'R₃C–H (Alkyl methine)',
    groupFormula: '>CH–',
    dataSheetCategory: 'R₃C–H (1.4–1.6 ppm)',
    explanation: 'Tertiary alkyl C–H proton in the 1.4–1.6 ppm region.',
    isBroad: false,
    disappearsWithD2O: false,
    deshieldingBondIds: [],
    allowSplitting: true,
  };
}

/**
 * Computes clean 2D coordinates for any generated molecular graph so the
 * interactive MoleculeViewer displays non-overlapping atoms and explicit bonds.
 */
function layoutMolecularGraph(
  atoms: GraphAtom[],
  bonds: GraphBond[]
): { width: number; height: number } {
  const atomsById = new Map(atoms.map((a) => [a.id, a]));
  const heavyAtoms = atoms.filter((a) => a.element !== 'H');
  const placed = new Set<string>();

  if (heavyAtoms.length === 0) {
    atoms.forEach((a, i) => {
      a.x = 100 + i * 70;
      a.y = 110;
    });
    return { width: 320, height: 220 };
  }

  // BFS-based spine & branch placement on heavy atoms
  const stepX = 92;
  const branchY = 78;

  // Find longest path among heavy atoms for main horizontal spine
  const heavyAdj = new Map<string, string[]>();
  for (const h of heavyAtoms) heavyAdj.set(h.id, []);
  for (const b of bonds) {
    const a1 = atomsById.get(b.from);
    const a2 = atomsById.get(b.to);
    if (a1 && a2 && a1.element !== 'H' && a2.element !== 'H') {
      heavyAdj.get(a1.id)!.push(a2.id);
      heavyAdj.get(a2.id)!.push(a1.id);
    }
  }

  const placeBenzeneRing = (startAtom: GraphAtom, startX: number, centerY: number, dirX: number) => {
    const ringMembers = heavyAtoms
      .filter((a) => a.ringGroup === startAtom.ringGroup)
      .sort((a, b) => (a.ringIndex ?? 0) - (b.ringIndex ?? 0));
    const radius = 52;
    const cx = startX + dirX * radius;
    // Place index 0 on the left if dirX > 0, or on the right if dirX < 0
    const startAngle = dirX > 0 ? Math.PI : 0;
    for (const m of ringMembers) {
      const idx = m.ringIndex ?? 0;
      const angle = startAngle + (idx * Math.PI) / 3;
      m.x = Math.round(cx + radius * Math.cos(angle));
      m.y = Math.round(centerY + radius * Math.sin(angle));
      placed.add(m.id);
    }
  };

  // Start from first heavy atom (leftmost token)
  const queue: Array<{ id: string; x: number; y: number; dirX: number; dirY: number }> = [];
  const startHeavy = heavyAtoms[0];
  if (startHeavy.isAromatic) {
    placeBenzeneRing(startHeavy, 110, 140, 1);
    const ringMembers = heavyAtoms.filter((a) => a.ringGroup === startHeavy.ringGroup);
    for (const rm of ringMembers) {
      for (const nxt of heavyAdj.get(rm.id) ?? []) {
        if (!placed.has(nxt)) {
          queue.push({ id: nxt, x: rm.x + stepX, y: rm.y, dirX: 1, dirY: 0 });
        }
      }
    }
  } else {
    startHeavy.x = 110;
    startHeavy.y = 140;
    placed.add(startHeavy.id);
    queue.push({ id: startHeavy.id, x: 110, y: 140, dirX: 1, dirY: 0 });
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currAtom = atomsById.get(curr.id)!;
    if (!placed.has(curr.id)) {
      if (currAtom.isAromatic) {
        placeBenzeneRing(currAtom, curr.x, curr.y, curr.dirX || 1);
      } else {
        currAtom.x = curr.x;
        currAtom.y = curr.y;
        placed.add(curr.id);
      }
    }

    const unplacedNeighbors = (heavyAdj.get(curr.id) ?? []).filter((nid) => !placed.has(nid));
    // Sort: non-carbonyl-oxygen main chain continuation first, double-bonded O second, short branches third
    unplacedNeighbors.sort((aId, bId) => {
      const aDeg = (heavyAdj.get(aId) ?? []).length;
      const bDeg = (heavyAdj.get(bId) ?? []).length;
      const aBond = bonds.find(
        (b) => (b.from === curr.id && b.to === aId) || (b.to === curr.id && b.from === aId)
      );
      const bBond = bonds.find(
        (b) => (b.from === curr.id && b.to === bId) || (b.to === curr.id && b.from === bId)
      );
      if (aBond?.order === 2 && atomsById.get(aId)?.element === 'O') return 1;
      if (bBond?.order === 2 && atomsById.get(bId)?.element === 'O') return -1;
      return bDeg - aDeg;
    });

    // Determine placement offsets around currAtom
    const usedAngles: number[] = [];
    for (const nid of heavyAdj.get(curr.id) ?? []) {
      if (placed.has(nid)) {
        const na = atomsById.get(nid)!;
        usedAngles.push(Math.atan2(na.y - currAtom.y, na.x - currAtom.x));
      }
    }

    const candidateDirs = [
      { dx: stepX, dy: 0 }, // right (main chain)
      { dx: 0, dy: -branchY }, // up
      { dx: 0, dy: branchY }, // down
      { dx: -stepX, dy: 0 }, // left
      { dx: stepX * 0.7, dy: -branchY * 0.85 },
      { dx: stepX * 0.7, dy: branchY * 0.85 },
    ];

    for (const nid of unplacedNeighbors) {
      const nAtom = atomsById.get(nid)!;
      const bond = bonds.find(
        (b) => (b.from === curr.id && b.to === nid) || (b.to === curr.id && b.from === nid)
      );
      // Carbonyl O= always goes straight up if available
      let chosen = candidateDirs[0];
      if (bond?.order === 2 && nAtom.element === 'O') {
        chosen = { dx: 0, dy: -branchY };
      } else {
        for (const cand of candidateDirs) {
          const ang = Math.atan2(cand.dy, cand.dx);
          const conflict = usedAngles.some(
            (ua) => Math.abs(Math.atan2(Math.sin(ang - ua), Math.cos(ang - ua))) < 0.55
          );
          if (!conflict) {
            chosen = cand;
            break;
          }
        }
      }
      const chosenAngle = Math.atan2(chosen.dy, chosen.dx);
      usedAngles.push(chosenAngle);

      const nx = Math.round(currAtom.x + chosen.dx);
      const ny = Math.round(currAtom.y + chosen.dy);
      if (nAtom.isAromatic) {
        placeBenzeneRing(nAtom, nx, ny, chosen.dx >= 0 ? 1 : -1);
        const ringMembers = heavyAtoms.filter((a) => a.ringGroup === nAtom.ringGroup);
        for (const rm of ringMembers) {
          for (const rNxt of heavyAdj.get(rm.id) ?? []) {
            if (!placed.has(rNxt)) {
              queue.push({ id: rNxt, x: rm.x + stepX, y: rm.y, dirX: 1, dirY: 0 });
            }
          }
        }
      } else {
        nAtom.x = nx;
        nAtom.y = ny;
        placed.add(nid);
        queue.push({ id: nid, x: nx, y: ny, dirX: Math.sign(chosen.dx) || 1, dirY: Math.sign(chosen.dy) });
      }
    }
  }

  // Place explicit Hydrogens cleanly radiating into open angles around their parent heavy atom
  const hDist = 48;
  for (const h of atoms.filter((a) => a.element === 'H')) {
    const neighs = getNeighbors(h.id, atomsById, bonds);
    if (neighs.length === 0) continue;
    const parent = neighs[0].atom;
    const parentNeighs = getNeighbors(parent.id, atomsById, bonds);
    const siblingHs = parentNeighs.filter((n) => n.atom.element === 'H').map((n) => n.atom);
    const heavyNeighs = parentNeighs.filter((n) => n.atom.element !== 'H').map((n) => n.atom);
    const hIndex = siblingHs.findIndex((sh) => sh.id === h.id);

    const occupiedAngles = heavyNeighs.map((hn) => Math.atan2(hn.y - parent.y, hn.x - parent.x));

    // Candidate angles in 8 directions, prefer cardinal (up/down/left/right)
    const preferredAngles = [
      -Math.PI / 2, // up
      Math.PI / 2, // down
      Math.PI, // left
      0, // right
      -Math.PI / 4,
      Math.PI / 4,
      (-3 * Math.PI) / 4,
      (3 * Math.PI) / 4,
    ];

    // If aromatic, point radially outward from ring center
    if (parent.isAromatic) {
      const ringMembers = heavyAtoms.filter((a) => a.ringGroup === parent.ringGroup);
      const rcx = ringMembers.reduce((s, a) => s + a.x, 0) / ringMembers.length;
      const rcy = ringMembers.reduce((s, a) => s + a.y, 0) / ringMembers.length;
      const outAngle = Math.atan2(parent.y - rcy, parent.x - rcx);
      h.x = Math.round(parent.x + hDist * Math.cos(outAngle));
      h.y = Math.round(parent.y + hDist * Math.sin(outAngle));
      continue;
    }

    const freeAngles = preferredAngles.filter((ang) =>
      occupiedAngles.every(
        (oa) => Math.abs(Math.atan2(Math.sin(ang - oa), Math.cos(ang - oa))) > 0.55
      )
    );
    const angle = freeAngles[hIndex % Math.max(1, freeAngles.length)] ?? (-Math.PI / 2 + hIndex * 1.2);
    h.x = Math.round(parent.x + hDist * Math.cos(angle));
    h.y = Math.round(parent.y + hDist * Math.sin(angle));
  }

  // Normalize bounding box with comfortable margin
  const pad = 42;
  const minX = Math.min(...atoms.map((a) => a.x));
  const maxX = Math.max(...atoms.map((a) => a.x));
  const minY = Math.min(...atoms.map((a) => a.y));
  const maxY = Math.max(...atoms.map((a) => a.y));

  for (const a of atoms) {
    a.x = Math.round(a.x - minX + pad);
    a.y = Math.round(a.y - minY + pad);
  }

  return {
    width: Math.max(360, Math.round(maxX - minX + pad * 2)),
    height: Math.max(200, Math.round(maxY - minY + pad * 2)),
  };
}

function computeMolecularFormula(atoms: GraphAtom[]): string {
  const counts: Record<string, number> = {};
  for (const a of atoms) {
    counts[a.element] = (counts[a.element] ?? 0) + 1;
  }
  const order = ['C', 'H', 'Br', 'Cl', 'N', 'O'];
  return order
    .filter((el) => counts[el])
    .map((el) => (counts[el] === 1 ? el : `${el}${counts[el]}`))
    .join('');
}

export function predictNMRFromFormula(rawInput: string): PredictionOutput {
  const cleaned = normalizeFormulaInput(rawInput);
  if (!cleaned) {
    return {
      ok: false,
      error: 'Please enter a condensed structural formula.',
      suggestion: 'Try CH3CH2OH, CH3COOCH2CH3, CH3CH2COOCH3, or (CH3)2CHOH.',
    };
  }

  try {
    const tokens = tokenizeCondensed(cleaned);
    const builder = new MolecularGraphBuilder();
    parseTokensIntoGraph(builder, tokens);

    const atoms = builder.atoms;
    const bonds = builder.bonds;
    const atomsById = new Map(atoms.map((a) => [a.id, a]));
    const warnings: string[] = [];

    const carbons = atoms.filter((a) => a.element === 'C');
    const hydrogens = atoms.filter((a) => a.element === 'H');
    if (carbons.length === 0) {
      return {
        ok: false,
        error: 'Formula must contain at least one carbon atom for organic NMR prediction.',
        suggestion: 'Examples: CH3CH2OH, CH3COCH3, CH3CH2COOH.',
      };
    }

    const symClasses = computeSymmetryClasses(atoms, bonds);
    const viewBox = layoutMolecularGraph(atoms, bonds);

    // Group equivalent Carbons (13C)
    const carbonGroups = new Map<string, GraphAtom[]>();
    for (const c of carbons) {
      const cls = symClasses.get(c.id)!;
      if (!carbonGroups.has(cls)) carbonGroups.set(cls, []);
      carbonGroups.get(cls)!.push(c);
    }

    const rawCarbonPeaks = Array.from(carbonGroups.entries()).map(([cls, cList]) => {
      const rep = cList[0];
      const info = classifyCarbon(rep, atomsById, bonds);
      const atomIds = cList.map((c) => c.id);
      const bondIds = Array.from(
        new Set(
          cList.flatMap((c) =>
            getNeighbors(c.id, atomsById, bonds)
              .filter((n) => n.atom.element !== 'H')
              .map((n) => n.bond.id)
          )
        )
      );
      return {
        cls,
        cList,
        ...info,
        atomIds,
        bondIds,
      };
    });

    rawCarbonPeaks.sort((a, b) => a.shift - b.shift);
    const carbonPeaks: CarbonPeak[] = rawCarbonPeaks.map((p, idx) => {
      const id = `pc${idx + 1}`;
      const label = String.fromCharCode(65 + (idx % 26));
      return {
        id,
        label,
        color: ENV_COLORS[idx % ENV_COLORS.length],
        chemicalShift: p.shift,
        range: p.range,
        carbonCount: p.cList.length,
        bondType: p.bondType,
        groupFormula: p.cList.length > 1 ? `${p.cList.length} × ${p.groupFormula}` : p.groupFormula,
        atomIds: p.atomIds,
        bondIds: p.bondIds,
        explanation:
          p.cList.length > 1
            ? `${p.cList.length} symmetry-equivalent carbons. ${p.explanation}`
            : p.explanation,
        dataSheetCategory: p.dataSheetCategory,
      };
    });

    const cAtomToEnv = new Map<string, string>();
    for (const cp of carbonPeaks) {
      for (const aid of cp.atomIds) cAtomToEnv.set(aid, cp.id);
    }

    // Group equivalent Hydrogens (1H)
    const protonGroups = new Map<string, GraphAtom[]>();
    for (const h of hydrogens) {
      const cls = symClasses.get(h.id)!;
      if (!protonGroups.has(cls)) protonGroups.set(cls, []);
      protonGroups.get(cls)!.push(h);
    }

    const rawProtonPeaks = Array.from(protonGroups.entries()).map(([cls, hList]) => {
      const repH = hList[0];
      const repNeigh = getNeighbors(repH.id, atomsById, bonds);
      const parent = repNeigh[0]?.atom;
      const info = parent
        ? classifyProton(repH, parent, atomsById, bonds)
        : {
            shift: 1.0,
            range: [0.7, 1.2] as [number, number],
            bondType: 'C–H',
            groupFormula: '–H',
            dataSheetCategory: 'R–CH₃ (0.7–1.2 ppm)',
            explanation: 'Hydrogen environment.',
            isBroad: false,
            disappearsWithD2O: false,
            deshieldingBondIds: [] as string[],
            allowSplitting: false,
          };

      // Calculate n (number of non-equivalent non-labile protons on adjacent carbon(s))
      let nAdjacent = 0;
      if (parent && parent.element === 'C' && info.allowSplitting) {
        const adjCarbons = getNeighbors(parent.id, atomsById, bonds)
          .filter((n) => n.atom.element === 'C')
          .map((n) => n.atom);

        for (const ac of adjCarbons) {
          // Do not couple to equivalent protons in the exact same symmetry class
          const acHs = getNeighbors(ac.id, atomsById, bonds)
            .filter(
              (n) =>
                n.atom.element === 'H' &&
                !n.atom.isLabileH &&
                !n.atom.isAldehydeH &&
                symClasses.get(n.atom.id) !== cls
            )
            .map((n) => n.atom);
          nAdjacent += acHs.length;
        }
      }

      const splitInfo = getSplittingFromAdjacent(nAdjacent);
      const atomIds = hList.map((x) => x.id);
      const bondIds = Array.from(
        new Set(hList.flatMap((x) => getNeighbors(x.id, atomsById, bonds).map((n) => n.bond.id)))
      );

      // Collect deshielding bonds across all equivalent parents
      const allDeshielding = new Set<string>(info.deshieldingBondIds);
      for (const hx of hList) {
        const p = getNeighbors(hx.id, atomsById, bonds)[0]?.atom;
        if (p) {
          const pInfo = classifyProton(hx, p, atomsById, bonds);
          pInfo.deshieldingBondIds.forEach((b) => allDeshielding.add(b));
        }
      }

      const splitExplanation =
        info.disappearsWithD2O
          ? 'Appears as a broad singlet (rapid proton exchange prevents splitting) and disappears on D₂O shake.'
          : nAdjacent === 0
          ? 'No non-equivalent protons on adjacent carbon atoms (n = 0), so appears as a singlet.'
          : `Coupled to n = ${nAdjacent} adjacent non-equivalent proton${nAdjacent > 1 ? 's' : ''}, splitting into n + 1 = ${nAdjacent + 1} peaks (${splitInfo.name.toLowerCase()}, ratio ${splitInfo.ratio.join(':')}).`;

      return {
        cls,
        hList,
        ...info,
        nAdjacent,
        splitInfo,
        atomIds,
        bondIds,
        deshieldingBondIds: Array.from(allDeshielding),
        fullExplanation: `${info.explanation} ${splitExplanation}`,
      };
    });

    rawProtonPeaks.sort((a, b) => a.shift - b.shift);
    const protonPeaks: ProtonPeak[] = rawProtonPeaks.map((p, idx) => {
      const id = `ph${idx + 1}`;
      const label = String.fromCharCode(65 + (idx % 26));
      return {
        id,
        label,
        color: ENV_COLORS[idx % ENV_COLORS.length],
        chemicalShift: Number(p.shift.toFixed(2)),
        range: p.range,
        integration: p.hList.length,
        adjacentProtons: p.nAdjacent,
        splitting: p.splitInfo.name,
        pascalRatio: p.splitInfo.ratio,
        jCouplingHz: p.nAdjacent > 0 ? 7.0 : undefined,
        isBroad: p.isBroad,
        disappearsWithD2O: p.disappearsWithD2O,
        bondType: p.bondType,
        groupFormula: p.groupFormula,
        atomIds: p.atomIds,
        bondIds: p.bondIds,
        deshieldingBondIds: p.deshieldingBondIds,
        explanation: p.fullExplanation,
        dataSheetCategory: p.dataSheetCategory,
      };
    });

    const hAtomToEnv = new Map<string, string>();
    for (const hp of protonPeaks) {
      for (const aid of hp.atomIds) hAtomToEnv.set(aid, hp.id);
    }

    const finalAtoms: AtomNode[] = atoms.map((a) => ({
      id: a.id,
      element: a.element,
      x: a.x,
      y: a.y,
      hEnvId: hAtomToEnv.get(a.id),
      cEnvId: cAtomToEnv.get(a.id),
    }));

    const finalBonds: BondEdge[] = bonds.map((b) => ({
      id: b.id,
      from: b.from,
      to: b.to,
      order: b.order,
      label: b.label,
    }));

    const molecularFormula = computeMolecularFormula(atoms);
    const hasLabile = protonPeaks.some((p) => p.disappearsWithD2O);
    if (hasLabile) {
      warnings.push(
        'Contains labile –OH or –NH proton(s): their exact ¹H shift varies with concentration/H-bonding and disappears on D₂O shake.'
      );
    }

    const molecule: MoleculeData = {
      id: `predicted-${cleaned.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      name: `Predicted: ${cleaned}`,
      molecularFormula,
      condensedFormula: cleaned,
      functionalGroup: detectFunctionalGroupLabel(protonPeaks, carbonPeaks),
      difficulty: 'A2 / Year 2',
      summary: `Predicted ${protonPeaks.length} ¹H environment${protonPeaks.length === 1 ? '' : 's'} and ${carbonPeaks.length} ¹³C environment${carbonPeaks.length === 1 ? '' : 's'} using A-Level chemical shift and n + 1 rules.`,
      symmetryNote:
        carbons.length > carbonPeaks.length
          ? `Molecular symmetry reduces ${carbons.length} carbons to ${carbonPeaks.length} unique ¹³C peaks.`
          : `All ${carbons.length} carbons are in chemically distinct environments.`,
      viewBox,
      atoms: finalAtoms,
      bonds: finalBonds,
      protonPeaks,
      carbonPeaks,
    };

    return {
      ok: true,
      formulaInput: cleaned,
      molecularFormula,
      nameGuess: cleaned,
      molecule,
      warnings,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to parse structural formula.',
      suggestion:
        'Use condensed A-Level notation such as CH3CH2COOCH3, (CH3)2CHOH, CH3CH2CHO, or C6H5CH3.',
    };
  }
}

function detectFunctionalGroupLabel(
  protonPeaks: ProtonPeak[],
  carbonPeaks: CarbonPeak[]
): string {
  if (carbonPeaks.some((c) => c.bondType.includes('Carboxylic acid'))) return 'Carboxylic acid';
  if (carbonPeaks.some((c) => c.bondType.includes('Ester'))) return 'Ester';
  if (carbonPeaks.some((c) => c.bondType.includes('Amide'))) return 'Amide';
  if (carbonPeaks.some((c) => c.bondType.includes('Aldehyde'))) return 'Aldehyde';
  if (carbonPeaks.some((c) => c.bondType.includes('Ketone'))) return 'Ketone';
  if (carbonPeaks.some((c) => c.bondType.includes('Nitrile'))) return 'Nitrile';
  if (protonPeaks.some((p) => p.bondType.includes('Phenol'))) return 'Phenol';
  if (protonPeaks.some((p) => p.bondType.includes('Alcohol'))) return 'Alcohol';
  if (protonPeaks.some((p) => p.bondType.includes('Amine'))) return 'Amine';
  if (carbonPeaks.some((c) => c.bondType.includes('C–O'))) return 'Ether';
  if (carbonPeaks.some((c) => c.bondType.includes('Halogenoalkane'))) return 'Halogenoalkane';
  if (carbonPeaks.some((c) => c.bondType.includes('Aromatic'))) return 'Arene';
  if (carbonPeaks.some((c) => c.bondType.includes('Alkene'))) return 'Alkene';
  return 'Alkane';
}

export const PREDICTOR_PRESETS: Array<{ label: string; formula: string; note: string }> = [
  { label: 'Methyl propanoate', formula: 'CH3CH2COOCH3', note: 'Ester isomer' },
  { label: 'Diethyl ether', formula: 'CH3CH2OCH2CH3', note: 'Symmetric ether' },
  { label: 'Pentan-3-one', formula: 'CH3CH2COCH2CH3', note: 'Symmetric ketone' },
  { label: '2-Chloropropane', formula: 'CH3CH(Cl)CH3', note: 'Doublet + septet' },
  { label: '2-Methylpropanoic acid', formula: '(CH3)2CHCOOH', note: 'Branched acid' },
  { label: 'Methylbenzene', formula: 'C6H5CH3', note: 'Aromatic ring' },
  { label: 'Propanenitrile', formula: 'CH3CH2CN', note: 'C≡N at 118 ppm' },
  { label: 'Ethyl methanoate', formula: 'HCOOCH2CH3', note: 'Formate ester' },
];
