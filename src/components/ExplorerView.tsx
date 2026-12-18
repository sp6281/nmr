import React, { useMemo, useState } from 'react';
import { Droplets, Layers, LineChart, RotateCcw } from 'lucide-react';
import { CURATED_MOLECULES } from '../chemistry/molecules';
import { ExamBoard, MoleculeData, NucleusType } from '../chemistry/types';
import { formatFormulaSubscripts } from '../chemistry/specData';
import { MoleculeViewer } from './MoleculeViewer';
import { SpectrumChart } from './SpectrumChart';

interface ExplorerViewProps {
  examBoard: ExamBoard;
  initialMoleculeId?: string;
  onSelectMoleculeExternal?: (id: string) => void;
}

export const ExplorerView: React.FC<ExplorerViewProps> = ({
  examBoard,
  initialMoleculeId,
  onSelectMoleculeExternal,
}) => {
  const [selectedMoleculeId, setSelectedMoleculeId] = useState<string>(
    initialMoleculeId ?? CURATED_MOLECULES[0].id
  );
  const [nucleus, setNucleus] = useState<NucleusType>('1H');
  const [selectedPeakId, setSelectedPeakId] = useState<string | null>(null);
  const [hoveredPeakId, setHoveredPeakId] = useState<string | null>(null);
  const [d2oShake, setD2oShake] = useState(false);
  const [showIntegration, setShowIntegration] = useState(true);
  const [showDataSheetBands, setShowDataSheetBands] = useState(false);

  // Sync if user jumped from Theory Guide
  React.useEffect(() => {
    if (initialMoleculeId && initialMoleculeId !== selectedMoleculeId) {
      setSelectedMoleculeId(initialMoleculeId);
      setSelectedPeakId(null);
      setHoveredPeakId(null);
      setD2oShake(false);
    }
  }, [initialMoleculeId]);

  const molecule: MoleculeData = useMemo(
    () =>
      CURATED_MOLECULES.find((m) => m.id === selectedMoleculeId) ??
      CURATED_MOLECULES[0],
    [selectedMoleculeId]
  );

  const peaks = nucleus === '1H' ? molecule.protonPeaks : molecule.carbonPeaks;
  const activePeakId = hoveredPeakId ?? selectedPeakId;
  const activePeak = peaks.find((p) => p.id === activePeakId) ?? null;
  const hasLabileProton = molecule.protonPeaks.some((p) => p.disappearsWithD2O);

  const handleChooseMolecule = (id: string) => {
    setSelectedMoleculeId(id);
    setSelectedPeakId(null);
    setHoveredPeakId(null);
    setD2oShake(false);
    onSelectMoleculeExternal?.(id);
  };

  const handleSwitchNucleus = (next: NucleusType) => {
    setNucleus(next);
    setSelectedPeakId(null);
    setHoveredPeakId(null);
    if (next === '13C') setD2oShake(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] gap-6 items-start">
      {/* Left Column: Curated A-Level Molecule Library */}
      <aside
        aria-label="A-Level molecule library"
        className="bg-white border border-slate-200 rounded-lg overflow-hidden"
      >
        <div className="px-4 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            A-Level Compound Library
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {CURATED_MOLECULES.length} core specification structures
          </p>
        </div>

        <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
          {CURATED_MOLECULES.map((mol) => {
            const isActive = mol.id === molecule.id;
            return (
              <button
                key={mol.id}
                type="button"
                onClick={() => handleChooseMolecule(mol.id)}
                className={`w-full text-left px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                  isActive
                    ? 'bg-blue-50/80 text-blue-950'
                    : 'bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={`text-sm font-semibold truncate ${
                      isActive ? 'text-blue-700' : 'text-slate-900'
                    }`}
                  >
                    {mol.name}
                  </span>
                  <span className="text-xs font-mono text-slate-500 shrink-0 tabular-nums">
                    {formatFormulaSubscripts(mol.molecularFormula)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <span>{mol.functionalGroup}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {mol.protonPeaks.length} ¹H / {mol.carbonPeaks.length} ¹³C
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Interactive Stage */}
      <div className="space-y-4 min-w-0">
        {/* Molecule Header & Instrument Controls */}
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  {molecule.name}
                </h1>
                <span className="font-mono text-sm text-slate-600">
                  {formatFormulaSubscripts(molecule.condensedFormula)}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{molecule.functionalGroup}</span>
                <span aria-hidden="true">·</span>
                <span>{formatFormulaSubscripts(molecule.molecularFormula)}</span>
                <span aria-hidden="true">·</span>
                <span>{molecule.difficulty}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {molecule.protonPeaks.length} ¹H peaks / {molecule.carbonPeaks.length} ¹³C peaks
                </span>
              </div>
            </div>

            {/* Nucleus Segmented Switcher */}
            <div
              role="tablist"
              aria-label="NMR nucleus selection"
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg shrink-0 self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={nucleus === '1H'}
                onClick={() => handleSwitchNucleus('1H')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  nucleus === '1H'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ¹H NMR (Proton)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={nucleus === '13C'}
                onClick={() => handleSwitchNucleus('13C')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  nucleus === '13C'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ¹³C NMR (Carbon-13)
              </button>
            </div>
          </div>

          <p className="mt-2 text-xs text-slate-600 leading-relaxed max-w-3xl">
            {molecule.summary}
          </p>

          {/* Interactive Spectrum Toolbar */}
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5 min-h-[34px]">
            <div className="flex flex-wrap items-center gap-2">
              {nucleus === '1H' && (
                <>
                  <button
                    type="button"
                    onClick={() => setD2oShake((v) => !v)}
                    aria-pressed={d2oShake}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      d2oShake
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                    {d2oShake ? 'D₂O Shake Active' : 'Add D₂O Shake'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowIntegration((v) => !v)}
                    aria-pressed={showIntegration}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      showIntegration
                        ? 'bg-blue-50 border-blue-200 text-blue-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <LineChart className="w-3.5 h-3.5" aria-hidden="true" />
                    Integration Curve
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setShowDataSheetBands((v) => !v)}
                aria-pressed={showDataSheetBands}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  showDataSheetBands
                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                {examBoard} Shift Bands
              </button>
            </div>

            {selectedPeakId && (
              <button
                type="button"
                onClick={() => setSelectedPeakId(null)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Clear selection
              </button>
            )}
          </div>

          {d2oShake && nucleus === '1H' && (
            <div
              role="status"
              className="mt-2.5 px-3 py-2 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900"
            >
              {hasLabileProton ? (
                <span>
                  <strong>D₂O Shake Result:</strong> Exchangeable –OH / –NH proton(s) swapped with deuterium (shown as <strong>D</strong> on the structure), causing their ¹H NMR peak to disappear!
                </span>
              ) : (
                <span>
                  <strong>D₂O Shake Result:</strong> No peaks disappeared — confirming this molecule contains no labile –OH or –NH protons.
                </span>
              )}
            </div>
          )}
        </div>

        {/* Two-Column Split: Interactive Displayed Structure + Bond-to-Peak Inspector */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4 items-stretch">
          <div className="flex flex-col min-w-0 h-[290px] xl:h-[416px]">
            <MoleculeViewer
              molecule={molecule}
              nucleus={nucleus}
              selectedPeakId={selectedPeakId}
              hoveredPeakId={hoveredPeakId}
              onSelectPeak={setSelectedPeakId}
              onHoverPeak={setHoveredPeakId}
              d2oShake={d2oShake}
            />
          </div>

          {/* Bond-to-Peak Inspector Panel (fixed height & minmax(0) width prevents all hover layout shift / flicker) */}
          <div
            className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between min-w-0 h-[416px] overflow-hidden"
            data-testid="peak-inspector"
          >
            <div className="flex-1 min-h-0 overflow-y-auto pr-1">
              {activePeak ? (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-500">
                        {hoveredPeakId && hoveredPeakId !== selectedPeakId
                          ? 'Previewing'
                          : 'Selected'}{' '}
                        {nucleus === '1H' ? '¹H Proton' : '¹³C Carbon'} Environment
                      </p>
                      <h2 className="mt-0.5 text-base font-bold text-slate-900 flex items-center gap-2">
                        <span
                          className="inline-flex items-center justify-center w-5 h-5 rounded text-xs font-bold text-white shrink-0"
                          style={{ backgroundColor: activePeak.color }}
                        >
                          {activePeak.label}
                        </span>
                        <span className="truncate">{activePeak.groupFormula}</span>
                      </h2>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-mono font-semibold text-slate-900 tabular-nums leading-tight">
                        δ {nucleus === '1H' ? activePeak.chemicalShift.toFixed(2) : activePeak.chemicalShift}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">ppm</div>
                    </div>
                  </div>

                  {/* Key Metrics Grid */}
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2.5 border-t border-slate-100 text-xs">
                    <div>
                      <div className="text-[11px] text-slate-500">Bond causing peak</div>
                      <div className="mt-0.5 font-semibold text-slate-900">
                        {activePeak.bondType}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Data Sheet range</div>
                      <div className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                        {activePeak.range[0]}–{activePeak.range[1]} ppm
                      </div>
                    </div>

                    {'splitting' in activePeak ? (
                      <>
                        <div>
                          <div className="text-[11px] text-slate-500">Integration / Protons</div>
                          <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                            {activePeak.integration}H equivalent
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Splitting (n + 1 rule)</div>
                          <div className="mt-0.5 font-semibold text-slate-900">
                            {activePeak.splitting}{' '}
                            <span className="font-mono font-normal text-slate-500">
                              (n = {activePeak.adjacentProtons})
                            </span>
                          </div>
                        </div>
                        {activePeak.pascalRatio.length > 1 && (
                          <div className="col-span-2 flex items-baseline justify-between gap-2">
                            <span className="text-[11px] text-slate-500">Pascal intensity ratio</span>
                            <span className="font-mono font-medium text-slate-800 tabular-nums">
                              {activePeak.pascalRatio.join(' : ')}
                            </span>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div>
                          <div className="text-[11px] text-slate-500">Equivalent carbons</div>
                          <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                            {activePeak.carbonCount}C in environment
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Peak multiplicity</div>
                          <div className="mt-0.5 font-semibold text-slate-900">
                            Singlet (proton-decoupled)
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-slate-100">
                    <div className="text-[11px] font-medium text-slate-500 mb-1">
                      Why this bond produces this peak
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {activePeak.explanation}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    Inspect Bonds & Peaks
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Hover or click any peak on the spectrum below—or any atom or bond on the displayed formula—to see exactly which bonds cause that signal, its chemical shift range, and its splitting rule.
                  </p>
                  <div className="pt-3 border-t border-slate-100">
                    <div className="text-xs font-medium text-slate-500">Symmetry Note</div>
                    <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                      {molecule.symmetryNote}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Environment Selector Buttons */}
            <div className="mt-3 pt-2.5 border-t border-slate-100 shrink-0">
              <div className="text-[11px] font-medium text-slate-500 mb-1.5">
                Jump to environment
              </div>
              <div className="flex flex-wrap gap-1.5">
                {peaks.map((p) => {
                  const isSel = selectedPeakId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPeakId(isSel ? null : p.id)}
                      onMouseEnter={() => setHoveredPeakId(p.id)}
                      onMouseLeave={() => setHoveredPeakId(null)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        isSel
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: p.color }}
                        aria-hidden="true"
                      />
                      <span>
                        Peak {p.label} ({p.groupFormula})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive NMR Spectrum */}
        <SpectrumChart
          molecule={molecule}
          nucleus={nucleus}
          examBoard={examBoard}
          selectedPeakId={selectedPeakId}
          hoveredPeakId={hoveredPeakId}
          onSelectPeak={setSelectedPeakId}
          onHoverPeak={setHoveredPeakId}
          d2oShake={d2oShake}
          showIntegration={showIntegration}
          showDataSheetBands={showDataSheetBands}
        />

        {/* Complete Peak-to-Bond Assignment Table */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">
              {nucleus === '1H' ? '¹H NMR' : '¹³C NMR'} Peak Assignment Table
            </h2>
            <span className="text-xs text-slate-500">
              Click any row to highlight bonds on the molecule
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Env</th>
                  <th className="py-2.5 px-4">Group / Bond</th>
                  <th className="py-2.5 px-4">δ (ppm)</th>
                  <th className="py-2.5 px-4">Data Sheet Range</th>
                  {nucleus === '1H' ? (
                    <>
                      <th className="py-2.5 px-4">Area</th>
                      <th className="py-2.5 px-4">Splitting (n + 1)</th>
                      <th className="py-2.5 px-4">D₂O Shake</th>
                    </>
                  ) : (
                    <th className="py-2.5 px-4">Equivalent Carbons</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {peaks.map((p) => {
                  const isSel = activePeakId === p.id;
                  return (
                    <tr
                      key={p.id}
                      onClick={() =>
                        setSelectedPeakId(selectedPeakId === p.id ? null : p.id)
                      }
                      onMouseEnter={() => setHoveredPeakId(p.id)}
                      onMouseLeave={() => setHoveredPeakId(null)}
                      className={`cursor-pointer transition-colors ${
                        isSel ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-semibold">
                        <span
                          className="inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold text-white"
                          style={{ backgroundColor: p.color }}
                        >
                          {p.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{p.bondType}</div>
                        <div className="text-xs font-mono text-slate-500">{p.groupFormula}</div>
                      </td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 tabular-nums">
                        {nucleus === '1H' ? p.chemicalShift.toFixed(2) : p.chemicalShift}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                        {p.range[0]}–{p.range[1]} ppm
                      </td>
                      {'splitting' in p ? (
                        <>
                          <td className="py-2.5 px-4 font-mono text-slate-800 tabular-nums">
                            {p.integration}H
                          </td>
                          <td className="py-2.5 px-4 text-slate-800">
                            {p.splitting}{' '}
                            <span className="text-xs font-mono text-slate-500">
                              (n={p.adjacentProtons})
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600">
                            {p.disappearsWithD2O ? 'Disappears' : 'Unchanged'}
                          </td>
                        </>
                      ) : (
                        <td className="py-2.5 px-4 font-mono text-slate-800 tabular-nums">
                          {p.carbonCount}C
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
