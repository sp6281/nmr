import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PASCAL_SPLITTING } from '../chemistry/specData';

interface TheoryGuideViewProps {
  onExploreMolecule: (moleculeId: string) => void;
}

const SPLITTING_EXAMPLES: Record<
  number,
  { group: string; compound: string; moleculeId: string; note: string }
> = {
  0: {
    group: 'CH₃–C(=O)–',
    compound: 'Propanone (CH₃COCH₃)',
    moleculeId: 'propanone',
    note: 'Adjacent carbonyl carbon bears 0 hydrogens (n = 0), so all 6 equivalent protons give a sharp singlet.',
  },
  1: {
    group: '(CH₃)₂CH–',
    compound: 'Propan-2-ol',
    moleculeId: 'propan-2-ol',
    note: 'The 6 methyl protons are adjacent to 1 central –CH– proton (n = 1), splitting into a 1:1 doublet.',
  },
  2: {
    group: 'CH₃–CH₂–O–',
    compound: 'Ethanol (CH₃CH₂OH)',
    moleculeId: 'ethanol',
    note: 'Methyl protons are adjacent to a –CH₂– group (n = 2), splitting into a 1:2:1 triplet.',
  },
  3: {
    group: '–O–CH₂–CH₃',
    compound: 'Ethyl ethanoate',
    moleculeId: 'ethyl-ethanoate',
    note: 'The –CH₂– protons are adjacent to a –CH₃ group (n = 3), splitting into a 1:3:3:1 quartet.',
  },
  4: {
    group: '–CH₂–CH₂–CH₂–',
    compound: 'Central CH₂ of a pentyl chain',
    moleculeId: '1-chloropropane',
    note: 'Four equivalent adjacent protons (n = 4) produce a 1:4:6:4:1 quintet.',
  },
  5: {
    group: 'CH₃–CH₂–CH₂Cl',
    compound: '1-Chloropropane',
    moleculeId: '1-chloropropane',
    note: 'Middle –CH₂– sits beside 3 + 2 = 5 protons (n = 5), appearing as a 1:5:10:10:5:1 sextet.',
  },
  6: {
    group: '(CH₃)₂CH(OH)',
    compound: 'Propan-2-ol',
    moleculeId: 'propan-2-ol',
    note: 'Central –CH– sits beside two equivalent –CH₃ groups (n = 6), splitting into a 7-line septet.',
  },
};

export const TheoryGuideView: React.FC<TheoryGuideViewProps> = ({
  onExploreMolecule,
}) => {
  const [nAdjacent, setNAdjacent] = useState(3);
  const split = PASCAL_SPLITTING[nAdjacent];
  const example = SPLITTING_EXAMPLES[nAdjacent];
  const maxRatio = Math.max(...split.ratio);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          A-Level NMR Specification Guide
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          Core principles tested across AQA (7405), OCR A (H432), and Edexcel (9CH0) A-Level Chemistry: the n + 1 splitting rule, TMS calibration, deuterated solvents, D₂O exchange, and symmetry.
        </p>
      </div>

      {/* Interactive n + 1 Splitting Explorer */}
      <section
        aria-labelledby="splitting-explorer-heading"
        className="bg-white border border-slate-200 rounded-lg p-6"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2
              id="splitting-explorer-heading"
              className="text-lg font-bold text-slate-900"
            >
              Interactive Spin–Spin Splitting Explorer (n + 1 Rule)
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Select the number of non-equivalent protons (n) on adjacent carbon atoms to inspect the resulting ¹H multiplet and Pascal intensity ratio.
            </p>
          </div>
          <div className="font-mono text-sm font-semibold text-blue-700 tabular-nums shrink-0">
            n = {nAdjacent} → n + 1 = {split.peaks} peaks ({split.name})
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-6 pt-5 items-center">
          {/* Interactive Controls */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="n-adjacent-slider"
                className="block text-xs font-semibold text-slate-700 mb-2"
              >
                Adjacent non-equivalent protons (n):{' '}
                <span className="font-mono text-blue-700">{nAdjacent}</span>
              </label>
              <input
                id="n-adjacent-slider"
                type="range"
                min={0}
                max={6}
                step={1}
                value={nAdjacent}
                onChange={(e) => setNAdjacent(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-1">
                {[0, 1, 2, 3, 4, 5, 6].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setNAdjacent(v)}
                    className={`px-2 py-0.5 rounded ${
                      nAdjacent === v
                        ? 'bg-blue-700 text-white font-bold'
                        : 'hover:bg-slate-100'
                    }`}
                  >
                    n={v}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-bold text-slate-900">
                  {split.name}
                </span>
                <span className="font-mono text-xs text-slate-700 tabular-nums">
                  Ratio {split.ratio.join(' : ')}
                </span>
              </div>
              <div className="text-xs text-slate-600">
                <strong>A-Level Example:</strong>{' '}
                <span className="font-mono text-slate-800">{example.group}</span>{' '}
                in {example.compound}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {example.note}
              </p>
              <button
                type="button"
                onClick={() => onExploreMolecule(example.moleculeId)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 pt-1"
              >
                Inspect in Explorer
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Crisp SVG Multiplet Visual */}
          <div className="bg-slate-50/70 border border-slate-200 rounded-lg p-4">
            <svg
              viewBox="0 0 420 175"
              className="w-full h-auto"
              role="img"
              aria-label={`${split.name} splitting pattern with ratio ${split.ratio.join(':')}`}
            >
              <line
                x1="24"
                y1="142"
                x2="396"
                y2="142"
                stroke="#334155"
                strokeWidth="1.5"
              />
              {split.ratio.map((val, idx) => {
                const spacing = split.ratio.length > 5 ? 46 : 56;
                const totalW = (split.ratio.length - 1) * spacing;
                const x = 210 - totalW / 2 + idx * spacing;
                const h = Math.max(18, (val / maxRatio) * 105);
                const topY = 142 - h;
                return (
                  <g key={idx}>
                    <path
                      d={`M ${x - 12} 142 Q ${x - 3} 142 ${x} ${topY} Q ${x + 3} 142 ${x + 12} 142`}
                      fill="#1D4ED8"
                      fillOpacity={0.14}
                      stroke="#1D4ED8"
                      strokeWidth="2.2"
                    />
                    <text
                      x={x}
                      y={topY - 8}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="#1E293B"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}
              <text
                x="210"
                y="164"
                textAnchor="middle"
                fontSize="11"
                fill="#64748B"
                fontFamily="DM Sans, sans-serif"
              >
                Relative sub-peak heights follow Pascal’s triangle ({split.ratio.join(':')})
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* Three Key Specification Pillars: TMS, CDCl3, D2O */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <article className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
          <div className="text-xs font-mono text-slate-500">01. Calibration Standard</div>
          <h3 className="text-base font-bold text-slate-900">
            Why TMS — Si(CH₃)₄ — Is Used
          </h3>
          <ul className="space-y-1.5 text-sm text-slate-600 list-disc pl-4 leading-relaxed">
            <li>
              <strong>Single sharp peak:</strong> 12 equivalent ¹H and 4 equivalent ¹³C nuclei give an intense signal at δ = 0.0 ppm.
            </li>
            <li>
              <strong>Upfield of organic signals:</strong> Silicon is less electronegative than carbon, strongly shielding the methyl groups.
            </li>
            <li>
              <strong>Inert & volatile:</strong> Unreactive, non-toxic, and low boiling point (~27 °C) so easily evaporated off to recover the sample.
            </li>
          </ul>
        </article>

        <article className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
          <div className="text-xs font-mono text-slate-500">02. Solvent Choice</div>
          <h3 className="text-base font-bold text-slate-900">
            Deuterated Solvents (CDCl₃)
          </h3>
          <ul className="space-y-1.5 text-sm text-slate-600 list-disc pl-4 leading-relaxed">
            <li>
              Ordinary solvents (like CHCl₃ or H₂O) contain ¹H nuclei that would swamp the sample’s spectrum.
            </li>
            <li>
              <strong>CDCl₃</strong> replaces ¹H with deuterium (²H), which does not absorb in the ¹H NMR region.
            </li>
            <li>
              CCl₄ is also accepted on older A-Level mark schemes (contains no hydrogen at all), though CDCl₃ is standard today.
            </li>
          </ul>
        </article>

        <article className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
          <div className="text-xs font-mono text-slate-500">03. Labile Proton Test</div>
          <h3 className="text-base font-bold text-slate-900">
            Shaking with Heavy Water (D₂O)
          </h3>
          <ul className="space-y-1.5 text-sm text-slate-600 list-disc pl-4 leading-relaxed">
            <li>
              Identifies exchangeable <strong>–OH</strong> (alcohol, phenol, carboxylic acid) and <strong>–NH / –NH₂</strong> (amine, amide) protons.
            </li>
            <li>
              Proton exchange occurs: <span className="font-mono text-xs">R–OH + D₂O ⇌ R–OD + HDO</span>.
            </li>
            <li>
              Because ²H gives no ¹H peak, the –OH or –NH peak <strong>disappears</strong> from the spectrum. Aldehyde –CHO does <strong>not</strong> disappear!
            </li>
          </ul>
        </article>
      </div>

      {/* Classic Exam Isomer Pairs */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            High-Frequency A-Level Isomer Comparisons
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Jump straight into the Explorer to compare how symmetry and bond orientation completely change the NMR spectrum.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-lg border border-slate-200 space-y-2">
            <div className="text-xs font-mono text-slate-500">C₄H₈O₂ Esters</div>
            <div className="text-sm font-bold text-slate-900">
              Ethyl ethanoate vs Methyl propanoate
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Both give a 3H triplet, 2H quartet, and 3H singlet—but the quartet jumps from 4.1 ppm (–O–CH₂–) to 2.3 ppm (–CO–CH₂–)!
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onExploreMolecule('ethyl-ethanoate')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Open Ethyl ethanoate
              </button>
              <button
                type="button"
                onClick={() => onExploreMolecule('methyl-propanoate')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Open Methyl propanoate
              </button>
            </div>
          </div>

          <div className="p-4 rounded-lg border border-slate-200 space-y-2">
            <div className="text-xs font-mono text-slate-500">C₃H₆O Carbonyls</div>
            <div className="text-sm font-bold text-slate-900">
              Propanal vs Propanone
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Propanone’s symmetry produces 1 ¹H singlet and 2 ¹³C peaks. Propanal gives 3 ¹H peaks (including –CHO at 9.8 ppm) and 3 ¹³C peaks.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onExploreMolecule('propanone')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Open Propanone
              </button>
              <button
                type="button"
                onClick={() => onExploreMolecule('propanal')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Open Propanal
              </button>
            </div>
          </div>

          <div className="p-4 rounded-lg border border-slate-200 space-y-2">
            <div className="text-xs font-mono text-slate-500">C₄H₁₀O Symmetry</div>
            <div className="text-sm font-bold text-slate-900">
              2-Methylpropan-2-ol vs Ethoxyethane
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Both give only 2 ¹H peaks and 2 ¹³C peaks—but 2-methylpropan-2-ol shows two singlets (9:1, D₂O active) while ethoxyethane shows a triplet + quartet (3:2, no D₂O change).
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onExploreMolecule('2-methylpropan-2-ol')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Open 2-Methylpropan-2-ol
              </button>
              <button
                type="button"
                onClick={() => onExploreMolecule('ethoxyethane')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Open Ethoxyethane
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
