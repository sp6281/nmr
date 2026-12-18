import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  Layers,
  RotateCcw,
  Target,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import {
  PREDICTOR_PRESETS,
  predictNMRFromFormula,
} from '../chemistry/nmrPredictor';
import { CURATED_MOLECULES } from '../chemistry/molecules';
import {
  ExamBoard,
  NucleusType,
  PredictionOutput,
  SplittingName,
} from '../chemistry/types';
import { formatFormulaSubscripts } from '../chemistry/specData';
import { MoleculeViewer } from './MoleculeViewer';
import { PlacedPredictionMarker, SpectrumChart } from './SpectrumChart';

interface PredictorViewProps {
  examBoard: ExamBoard;
}

const FRAGMENT_BUTTONS = [
  'CH3',
  'CH2',
  'CH',
  'CO',
  'COO',
  'COOH',
  'CHO',
  'OH',
  'NH2',
  'Cl',
  'C6H5',
  '(CH3)2',
];

const SPLITTING_OPTIONS: SplittingName[] = [
  'Singlet',
  'Doublet',
  'Triplet',
  'Quartet',
  'Quintet',
  'Sextet',
  'Septet',
  'Multiplet',
];

export const PredictorView: React.FC<PredictorViewProps> = ({ examBoard }) => {
  const [subMode, setSubMode] = useState<'formula' | 'challenge'>('formula');

  // --- Mode A: Formula-to-Spectrum Predictor ---
  const [formulaInput, setFormulaInput] = useState('CH3CH2COOCH3');
  const [prediction, setPrediction] = useState<PredictionOutput>(() =>
    predictNMRFromFormula('CH3CH2COOCH3')
  );
  const [predNucleus, setPredNucleus] = useState<NucleusType>('1H');
  const [predSelectedPeakId, setPredSelectedPeakId] = useState<string | null>(null);
  const [predHoveredPeakId, setPredHoveredPeakId] = useState<string | null>(null);
  const [predD2o, setPredD2o] = useState(false);
  const [predShowBands, setPredShowBands] = useState(true);

  const runPrediction = (formula: string) => {
    setFormulaInput(formula);
    const out = predictNMRFromFormula(formula);
    setPrediction(out);
    setPredSelectedPeakId(null);
    setPredHoveredPeakId(null);
    setPredD2o(false);
  };

  const handleFormulaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runPrediction(formulaInput);
  };

  // --- Mode B: Interactive Place-the-Peak Prediction Challenge ---
  const [challengeMolIndex, setChallengeMolIndex] = useState(0);
  const [challengeNucleus, setChallengeNucleus] = useState<NucleusType>('1H');
  const [targetPeakIndex, setTargetPeakIndex] = useState(1); // default to ethanol -CH2-O-
  const [placedPpm, setPlacedPpm] = useState<number | null>(null);
  const [predictedSplitting, setPredictedSplitting] =
    useState<SplittingName>('Quartet');
  const [challengeChecked, setChallengeChecked] = useState(false);

  const challengeMol = CURATED_MOLECULES[challengeMolIndex];
  const challengePeaks =
    challengeNucleus === '1H'
      ? challengeMol.protonPeaks
      : challengeMol.carbonPeaks;
  const safeTargetIndex = targetPeakIndex % challengePeaks.length;
  const targetPeak = challengePeaks[safeTargetIndex];

  const resetChallengePlacement = () => {
    setPlacedPpm(null);
    setChallengeChecked(false);
  };

  const handleNextChallenge = () => {
    if (safeTargetIndex + 1 < challengePeaks.length) {
      setTargetPeakIndex(safeTargetIndex + 1);
    } else {
      setChallengeMolIndex((i) => (i + 1) % CURATED_MOLECULES.length);
      setTargetPeakIndex(0);
    }
    resetChallengePlacement();
  };

  const challengeEvaluation = useMemo(() => {
    if (!challengeChecked || placedPpm === null) return null;
    const tol = challengeNucleus === '1H' ? 0.6 : 16;
    const inRange =
      placedPpm >= targetPeak.range[0] - (challengeNucleus === '1H' ? 0.15 : 4) &&
      placedPpm <= targetPeak.range[1] + (challengeNucleus === '1H' ? 0.15 : 4);
    const closeToActual = Math.abs(placedPpm - targetPeak.chemicalShift) <= tol;
    const shiftCorrect = inRange || closeToActual;

    const splittingCorrect =
      challengeNucleus === '13C' ||
      ('splitting' in targetPeak && predictedSplitting === targetPeak.splitting);

    return {
      shiftCorrect,
      splittingCorrect,
      deltaDiff: Math.abs(placedPpm - targetPeak.chemicalShift),
    };
  }, [challengeChecked, placedPpm, challengeNucleus, targetPeak, predictedSplitting]);

  const placedMarkers: PlacedPredictionMarker[] =
    placedPpm !== null
      ? [
          {
            id: 'student-marker',
            label: 'Your prediction',
            ppm: placedPpm,
            color: '#1D4ED8',
          },
        ]
      : [];

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            NMR Peak Predictor
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Predict ¹H and ¹³C NMR spectra from any A-Level structural formula, or test yourself by placing peaks directly onto the chemical shift axis.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Predictor mode"
          className="inline-flex items-center p-1 bg-slate-100 rounded-lg shrink-0 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'formula'}
            onClick={() => setSubMode('formula')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subMode === 'formula'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Formula Predictor
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'challenge'}
            onClick={() => setSubMode('challenge')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subMode === 'challenge'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Place-the-Peak Challenge
          </button>
        </div>
      </div>

      {/* MODE A: FORMULA PREDICTOR */}
      {subMode === 'formula' && (
        <div className="space-y-5">
          {/* Input & Fragment Builder Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <form
              onSubmit={handleFormulaSubmit}
              className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
            >
              <div className="flex-1">
                <label
                  htmlFor="condensed-formula-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Condensed Structural Formula
                </label>
                <input
                  id="condensed-formula-input"
                  type="text"
                  value={formulaInput}
                  onChange={(e) => setFormulaInput(e.target.value)}
                  placeholder="e.g. CH3CH2COOCH3, (CH3)2CHOH, C6H5CH3, CH3CH2CHO"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Predict Spectrum
              </button>
              <button
                type="button"
                onClick={() => setFormulaInput('')}
                className="px-3.5 py-2.5 text-sm font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            </form>

            {/* Quick Structural Fragment Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs text-slate-500 mr-1">Append group:</span>
              {FRAGMENT_BUTTONS.map((frag) => (
                <button
                  key={frag}
                  type="button"
                  onClick={() => setFormulaInput((prev) => prev + frag)}
                  className="px-2.5 py-1 text-xs font-mono font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap shrink-0"
                >
                  +{frag}
                </button>
              ))}
            </div>

            {/* Example Presets */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Quick examples:</span>
              {PREDICTOR_PRESETS.map((preset) => (
                <button
                  key={preset.formula}
                  type="button"
                  onClick={() => runPrediction(preset.formula)}
                  className={`px-2.5 py-1 text-xs rounded border transition-colors whitespace-nowrap shrink-0 ${
                    formulaInput === preset.formula
                      ? 'bg-blue-50 border-blue-300 text-blue-800 font-medium'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}{' '}
                  <span className="font-mono text-slate-400">
                    ({preset.formula})
                  </span>
                </button>
              ))}
            </div>

            {!prediction.ok && (
              <div
                role="alert"
                className="p-3.5 rounded-md bg-rose-50 border border-rose-200 text-sm text-rose-900 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
                <div>
                  <div className="font-semibold">{prediction.error}</div>
                  {prediction.suggestion && (
                    <div className="text-xs text-rose-700 mt-0.5">
                      {prediction.suggestion}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Prediction Result Stage */}
          {prediction.ok && (
            <div className="space-y-5" data-testid="prediction-results">
              {/* Result Summary Bar */}
              <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <h2 className="text-lg font-bold font-mono text-slate-900">
                      {formatFormulaSubscripts(prediction.formulaInput)}
                    </h2>
                    <span className="text-xs text-slate-500">
                      {formatFormulaSubscripts(prediction.molecularFormula)} ·{' '}
                      {prediction.molecule.functionalGroup} ·{' '}
                      {prediction.molecule.protonPeaks.length} ¹H peaks ·{' '}
                      {prediction.molecule.carbonPeaks.length} ¹³C peaks
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    {prediction.molecule.symmetryNote}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div
                    role="tablist"
                    aria-label="Predicted spectrum nucleus"
                    className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={predNucleus === '1H'}
                      onClick={() => {
                        setPredNucleus('1H');
                        setPredSelectedPeakId(null);
                      }}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        predNucleus === '1H'
                          ? 'bg-white text-blue-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ¹H Spectrum
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={predNucleus === '13C'}
                      onClick={() => {
                        setPredNucleus('13C');
                        setPredSelectedPeakId(null);
                        setPredD2o(false);
                      }}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        predNucleus === '13C'
                          ? 'bg-white text-blue-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ¹³C Spectrum
                    </button>
                  </div>

                  {predNucleus === '1H' && (
                    <button
                      type="button"
                      onClick={() => setPredD2o((v) => !v)}
                      aria-pressed={predD2o}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        predD2o
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                      {predD2o ? 'D₂O Shake On' : 'D₂O Shake'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPredShowBands((v) => !v)}
                    aria-pressed={predShowBands}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      predShowBands
                        ? 'bg-blue-50 border-blue-200 text-blue-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    Shift Bands
                  </button>
                </div>
              </div>

              {/* Predicted Spectrum */}
              <SpectrumChart
                molecule={prediction.molecule}
                nucleus={predNucleus}
                examBoard={examBoard}
                selectedPeakId={predSelectedPeakId}
                hoveredPeakId={predHoveredPeakId}
                onSelectPeak={setPredSelectedPeakId}
                onHoverPeak={setPredHoveredPeakId}
                d2oShake={predD2o}
                showIntegration={true}
                showDataSheetBands={predShowBands}
              />

              {/* Auto-Laid-Out Structure + Predicted Peak Table */}
              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-5 items-stretch">
                <div className="h-[290px] xl:h-auto xl:min-h-[300px] min-w-0 flex flex-col">
                  <MoleculeViewer
                    molecule={prediction.molecule}
                    nucleus={predNucleus}
                    selectedPeakId={predSelectedPeakId}
                    hoveredPeakId={predHoveredPeakId}
                    onSelectPeak={setPredSelectedPeakId}
                    onHoverPeak={setPredHoveredPeakId}
                    d2oShake={predD2o}
                  />
                </div>

                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Predicted {predNucleus === '1H' ? '¹H' : '¹³C'} Environments
                    </h3>
                    <span className="text-xs text-slate-500">
                      Click any row to highlight bonds
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="py-2 px-3">Env</th>
                          <th className="py-2 px-3">Bond Environment</th>
                          <th className="py-2 px-3">Predicted δ</th>
                          <th className="py-2 px-3">Spec Range</th>
                          {predNucleus === '1H' ? (
                            <>
                              <th className="py-2 px-3">Area</th>
                              <th className="py-2 px-3">Splitting</th>
                            </>
                          ) : (
                            <th className="py-2 px-3">Carbons</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(predNucleus === '1H'
                          ? prediction.molecule.protonPeaks
                          : prediction.molecule.carbonPeaks
                        ).map((p) => {
                          const isActive =
                            (predHoveredPeakId ?? predSelectedPeakId) === p.id;
                          return (
                            <tr
                              key={p.id}
                              onClick={() =>
                                setPredSelectedPeakId(
                                  predSelectedPeakId === p.id ? null : p.id
                                )
                              }
                              onMouseEnter={() => setPredHoveredPeakId(p.id)}
                              onMouseLeave={() => setPredHoveredPeakId(null)}
                              className={`cursor-pointer transition-colors ${
                                isActive ? 'bg-blue-50/75' : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-2.5 px-3">
                                <span
                                  className="inline-flex items-center justify-center w-5 h-5 rounded text-[11px] font-bold text-white"
                                  style={{ backgroundColor: p.color }}
                                >
                                  {p.label}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-medium text-slate-900">
                                  {p.bondType}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {p.explanation}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                {predNucleus === '1H'
                                  ? p.chemicalShift.toFixed(2)
                                  : p.chemicalShift}{' '}
                                ppm
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                                {p.range[0]}–{p.range[1]}
                              </td>
                              {'splitting' in p ? (
                                <>
                                  <td className="py-2.5 px-3 font-mono text-slate-800 tabular-nums">
                                    {p.integration}H
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-800 whitespace-nowrap">
                                    {p.splitting}
                                  </td>
                                </>
                              ) : (
                                <td className="py-2.5 px-3 font-mono text-slate-800 tabular-nums">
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
          )}
        </div>
      )}

      {/* MODE B: INTERACTIVE PLACE-THE-PEAK CHALLENGE */}
      {subMode === 'challenge' && (
        <div className="space-y-5" data-testid="place-peak-challenge">
          {/* Challenge Controls */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold text-slate-700" htmlFor="challenge-mol-select">
                Compound:
              </label>
              <select
                id="challenge-mol-select"
                value={challengeMolIndex}
                onChange={(e) => {
                  setChallengeMolIndex(Number(e.target.value));
                  setTargetPeakIndex(0);
                  resetChallengePlacement();
                }}
                className="px-3 py-1.5 text-sm bg-slate-50 border border-slate-300 rounded-md text-slate-900"
              >
                {CURATED_MOLECULES.map((m, idx) => (
                  <option key={m.id} value={idx}>
                    {m.name} ({m.condensedFormula})
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setChallengeNucleus('1H');
                    setTargetPeakIndex(0);
                    resetChallengePlacement();
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 ${
                    challengeNucleus === '1H'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  ¹H NMR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChallengeNucleus('13C');
                    setTargetPeakIndex(0);
                    resetChallengePlacement();
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 ${
                    challengeNucleus === '13C'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  ¹³C NMR
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Target className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
              <span>
                Target:{' '}
                <strong className="text-slate-900">
                  Environment {targetPeak.label} ({targetPeak.groupFormula})
                </strong>
              </span>
            </div>
          </div>

          {/* Molecule with Target Environment Highlighted + Prediction Controls */}
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-5 items-stretch">
            <div className="h-[290px] xl:h-auto xl:min-h-[320px] min-w-0 flex flex-col">
              <MoleculeViewer
                molecule={challengeMol}
                nucleus={challengeNucleus}
                selectedPeakId={targetPeak.id}
                hoveredPeakId={null}
                onSelectPeak={() => {}}
                onHoverPeak={() => {}}
              />
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4 min-w-0">
              <div className="space-y-3">
                <h2 className="text-base font-bold text-slate-900">
                  Predict Peak {targetPeak.label} in {challengeMol.name}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Look at the highlighted {challengeNucleus === '1H' ? 'protons and C–H / O–H bonds' : 'carbon atom(s) and bonds'} on the structure. Click anywhere on the blank {challengeNucleus} spectrum axis below to place your predicted chemical shift δ (ppm).
                </p>

                <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">
                    Your placed chemical shift
                  </span>
                  <span className="text-base font-mono font-bold text-blue-700 tabular-nums">
                    {placedPpm !== null
                      ? `δ ${challengeNucleus === '13C' ? placedPpm : placedPpm.toFixed(1)} ppm`
                      : 'Click axis below'}
                  </span>
                </div>

                {/* Splitting selector for 1H NMR */}
                {challengeNucleus === '1H' && (
                  <div>
                    <label
                      htmlFor="splitting-predict-select"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Predict splitting pattern (n + 1 rule)
                    </label>
                    <div className="grid grid-cols-4 gap-1.5" id="splitting-predict-select">
                      {SPLITTING_OPTIONS.map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          disabled={challengeChecked}
                          onClick={() => setPredictedSplitting(sp)}
                          className={`px-2 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                            predictedSplitting === sp
                              ? 'bg-blue-700 text-white border-blue-700'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {sp}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={placedPpm === null || challengeChecked}
                  onClick={() => setChallengeChecked(true)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Check Prediction
                </button>
                <button
                  type="button"
                  onClick={resetChallengePlacement}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleNextChallenge}
                  className="ml-auto inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0"
                >
                  Next Environment
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Placement Axis */}
          <SpectrumChart
            molecule={challengeMol}
            nucleus={challengeNucleus}
            examBoard={examBoard}
            selectedPeakId={challengeChecked ? targetPeak.id : null}
            hoveredPeakId={null}
            onSelectPeak={() => {}}
            onHoverPeak={() => {}}
            placementMode={!challengeChecked}
            placedMarkers={placedMarkers}
            onPlacePpm={(ppm) => setPlacedPpm(ppm)}
            hideRealPeaks={!challengeChecked}
            showIntegration={false}
            showDataSheetBands={challengeChecked}
          />

          {/* Graded Feedback Banner */}
          {challengeChecked && challengeEvaluation && (
            <div
              role="status"
              className={`p-5 rounded-lg border ${
                challengeEvaluation.shiftCorrect &&
                challengeEvaluation.splittingCorrect
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className={`w-5 h-5 mt-0.5 shrink-0 ${
                    challengeEvaluation.shiftCorrect &&
                    challengeEvaluation.splittingCorrect
                      ? 'text-emerald-600'
                      : 'text-amber-600'
                  }`}
                  aria-hidden="true"
                />
                <div className="space-y-1.5 text-sm">
                  <div className="font-bold">
                    {challengeEvaluation.shiftCorrect &&
                    challengeEvaluation.splittingCorrect
                      ? 'Spot on! Your prediction matches the A-Level specification.'
                      : 'Review the A-Level assignment below and compare with your marker:'}
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-mono">
                    <span>
                      Your δ: {placedPpm} ppm ({challengeEvaluation.shiftCorrect ? 'Within range ✓' : 'Outside range ✗'})
                    </span>
                    <span>
                      Actual δ: {targetPeak.chemicalShift} ppm (Spec range: {targetPeak.range[0]}–{targetPeak.range[1]} ppm)
                    </span>
                    {'splitting' in targetPeak && (
                      <span>
                        Splitting: You chose {predictedSplitting} · Actual: {targetPeak.splitting} (n = {targetPeak.adjacentProtons}){' '}
                        {challengeEvaluation.splittingCorrect ? '✓' : '✗'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed pt-1">
                    <strong>Explanation:</strong> {targetPeak.explanation}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
