import React, { useMemo, useRef, useState } from 'react';
import {
  CarbonPeak,
  ExamBoard,
  MoleculeData,
  NucleusType,
  ProtonPeak,
} from '../chemistry/types';
import { CARBON_DATA_SHEET, PROTON_DATA_SHEET } from '../chemistry/specData';

export interface PlacedPredictionMarker {
  id: string;
  label: string;
  ppm: number;
  color: string;
}

interface SpectrumChartProps {
  molecule: MoleculeData;
  nucleus: NucleusType;
  examBoard: ExamBoard;
  selectedPeakId: string | null;
  hoveredPeakId: string | null;
  onSelectPeak: (peakId: string | null) => void;
  onHoverPeak: (peakId: string | null) => void;
  d2oShake?: boolean;
  showIntegration?: boolean;
  showDataSheetBands?: boolean;
  /** Optional interactive axis placement mode for the "Place-the-Peak" challenge */
  placementMode?: boolean;
  placedMarkers?: PlacedPredictionMarker[];
  onPlacePpm?: (ppm: number) => void;
  hideRealPeaks?: boolean;
}

const CHART_W = 820;
const CHART_H = 268;
const PAD_L = 36;
const PAD_R = 36;
const PAD_T = 46;
const PAD_B = 42;
const PLOT_W = CHART_W - PAD_L - PAD_R;
const PLOT_H = CHART_H - PAD_T - PAD_B;
const BASELINE_Y = PAD_T + PLOT_H;

function formatProtonShiftShort(ppm: number): string {
  const fixed = ppm.toFixed(2);
  return fixed.endsWith('0') ? ppm.toFixed(1) : fixed;
}

function lorentzian(x: number, x0: number, gamma: number): number {
  const d = (x - x0) / gamma;
  return 1 / (1 + d * d);
}

export const SpectrumChart: React.FC<SpectrumChartProps> = ({
  molecule,
  nucleus,
  examBoard,
  selectedPeakId,
  hoveredPeakId,
  onSelectPeak,
  onHoverPeak,
  d2oShake = false,
  showIntegration = true,
  showDataSheetBands = false,
  placementMode = false,
  placedMarkers = [],
  onPlacePpm,
  hideRealPeaks = false,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [cursorPpm, setCursorPpm] = useState<number | null>(null);

  const activePeakId = hoveredPeakId ?? selectedPeakId;

  const maxPpm = useMemo(() => {
    if (nucleus === '13C') return 220;
    const highest = Math.max(
      10,
      ...molecule.protonPeaks.map((p) => p.chemicalShift)
    );
    return highest > 10.5 ? 12.5 : 10.5;
  }, [nucleus, molecule.protonPeaks]);

  // Standard NMR convention: High ppm (downfield) on LEFT, 0 ppm (TMS) on RIGHT
  const ppmToX = (ppm: number): number => {
    const clamped = Math.max(-0.3, Math.min(maxPpm, ppm));
    return PAD_L + ((maxPpm - clamped) / (maxPpm + 0.3)) * PLOT_W;
  };

  const xToPpm = (x: number): number => {
    const ratio = (x - PAD_L) / PLOT_W;
    const ppm = maxPpm - ratio * (maxPpm + 0.3);
    return Math.max(0, Math.min(maxPpm, ppm));
  };

  const ticks = useMemo(() => {
    if (nucleus === '13C') {
      return [220, 200, 180, 160, 140, 120, 100, 80, 60, 40, 20, 0];
    }
    const maxInt = Math.floor(maxPpm);
    const list: number[] = [];
    for (let v = maxInt; v >= 0; v--) list.push(v);
    return list;
  }, [nucleus, maxPpm]);

  // Reserve vertical space at top of plot for Shift Band header rail + 2-line peak labels
  const bandRailHeight = showDataSheetBands ? 22 : 0;
  const maxPeakHeight = PLOT_H - bandRailHeight - 36;

  // Generate SVG path for each 1H multiplet peak
  const protonPaths = useMemo(() => {
    if (nucleus !== '1H') return [];
    const maxIntegration = Math.max(
      1,
      ...molecule.protonPeaks.map((p) => p.integration)
    );

    return molecule.protonPeaks.map((peak) => {
      const ratio = peak.pascalRatio.length > 0 ? peak.pascalRatio : [1];
      const maxRatio = Math.max(...ratio);
      const sumRatio = ratio.reduce((s, r) => s + r, 0);
      // Scale peak height by integration & multiplicity while staying safely below label rail
      const areaScale = 0.45 + 0.55 * (peak.integration / maxIntegration);
      const heightPx = Math.min(
        maxPeakHeight,
        maxPeakHeight * areaScale * (peak.isBroad ? 0.56 : Math.min(1.0, (maxRatio / sumRatio) * 1.65 + 0.36))
      );

      // Spacing between multiplet sub-lines in ppm (visual ~0.095 ppm so splitting is crystal clear!)
      const jPpm = peak.isBroad ? 0 : 0.095;
      const halfSpan = ((ratio.length - 1) * jPpm) / 2;
      const subPeaks = ratio.map((r, idx) => ({
        center: peak.chemicalShift + halfSpan - idx * jPpm,
        amp: r / maxRatio,
      }));

      const gamma = peak.isBroad ? 0.14 : 0.022;
      const windowHalf = peak.isBroad ? 0.65 : halfSpan + 0.22;
      const steps = peak.isBroad ? 50 : Math.max(60, ratio.length * 20);

      const pts: string[] = [];
      let peakTopY = BASELINE_Y;

      for (let i = 0; i <= steps; i++) {
        const ppm = peak.chemicalShift - windowHalf + (2 * windowHalf * i) / steps;
        let intensity = 0;
        for (const sp of subPeaks) {
          intensity += sp.amp * lorentzian(ppm, sp.center, gamma);
        }
        // Normalize so tallest sub-peak stays cleanly below label & band rail
        const y = BASELINE_Y - Math.min(maxPeakHeight, intensity * heightPx);
        if (y < peakTopY) peakTopY = y;
        const x = ppmToX(ppm);
        pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }

      return {
        peak,
        d: pts.join(' '),
        centerX: ppmToX(peak.chemicalShift),
        topY: peakTopY,
        hitWidth: Math.max(30, Math.abs(ppmToX(peak.chemicalShift - windowHalf) - ppmToX(peak.chemicalShift + windowHalf))),
      };
    });
  }, [molecule.protonPeaks, nucleus, maxPpm, maxPeakHeight]);

  // Stepped integration curve for 1H NMR (classic cumulative step right-to-left or left-to-right)
  const integrationPath = useMemo(() => {
    if (nucleus !== '1H' || !showIntegration || hideRealPeaks) return '';
    const visiblePeaks = molecule.protonPeaks
      .filter((p) => !(d2oShake && p.disappearsWithD2O))
      .slice()
      .sort((a, b) => a.chemicalShift - b.chemicalShift); // right (0 ppm) to left (high ppm)

    if (visiblePeaks.length === 0) return '';
    const totalH = visiblePeaks.reduce((s, p) => s + p.integration, 0);
    const maxStepH = maxPeakHeight * 0.88;

    let cum = 0;
    const pts: string[] = [];
    // Start at right side (near 0.2 ppm)
    pts.push(`M ${ppmToX(0.2).toFixed(1)} ${(BASELINE_Y - 6).toFixed(1)}`);

    for (const p of visiblePeaks) {
      const xRight = ppmToX(p.chemicalShift - 0.18);
      const xLeft = ppmToX(p.chemicalShift + 0.18);
      const yBefore = BASELINE_Y - 6 - (cum / totalH) * maxStepH;
      cum += p.integration;
      const yAfter = BASELINE_Y - 6 - (cum / totalH) * maxStepH;
      pts.push(`L ${xRight.toFixed(1)} ${yBefore.toFixed(1)}`);
      pts.push(`L ${xLeft.toFixed(1)} ${yAfter.toFixed(1)}`);
    }

    const finalY = BASELINE_Y - 6 - maxStepH;
    pts.push(`L ${PAD_L.toFixed(1)} ${finalY.toFixed(1)}`);
    return pts.join(' ');
  }, [nucleus, showIntegration, hideRealPeaks, molecule.protonPeaks, d2oShake, maxPpm, maxPeakHeight]);

  // Curated key data sheet bands to overlay cleanly when toggled on
  const overlayBands = useMemo(() => {
    if (!showDataSheetBands) return [];
    const source = nucleus === '1H' ? PROTON_DATA_SHEET : CARBON_DATA_SHEET;
    const selectedIds =
      nucleus === '1H'
        ? ['h-ch3', 'h-c-co', 'h-c-o', 'h-alkene', 'h-aromatic', 'h-cho', 'h-cooh']
        : ['c-c', 'c-o', 'c-aromatic', 'c-acyl', 'c-ketone-ald'];
    return source
      .filter((entry) => selectedIds.includes(entry.id))
      .map((entry) => ({
        id: entry.id,
        label: entry.structuralNotation,
        range: entry.ranges[examBoard],
      }));
  }, [showDataSheetBands, nucleus, examBoard]);

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = CHART_W / rect.width;
    const x = (e.clientX - rect.left) * scaleX;
    if (x >= PAD_L && x <= CHART_W - PAD_R) {
      setCursorPpm(xToPpm(x));
    } else {
      setCursorPpm(null);
    }
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!placementMode || !onPlacePpm) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = CHART_W / rect.width;
    const x = (e.clientX - rect.left) * scaleX;
    if (x >= PAD_L && x <= CHART_W - PAD_R) {
      const ppm = xToPpm(x);
      onPlacePpm(nucleus === '13C' ? Math.round(ppm) : Number(ppm.toFixed(1)));
    }
  };

  const tmsX = ppmToX(0);

  return (
    <div className="relative w-full bg-white rounded-lg border border-slate-200 overflow-hidden">
      {/* Live cursor ppm HUD in top-right */}
      <div className="absolute top-2.5 right-3 z-10 flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-600 pointer-events-none">
        <span>
          {nucleus === '1H' ? '¹H NMR (CDCl₃)' : '¹³C NMR (Proton-decoupled)'}
        </span>
        <span className="text-slate-300">|</span>
        <span className="min-w-[92px] text-right font-medium text-slate-800 whitespace-nowrap">
          {cursorPpm !== null
            ? `δ ${nucleus === '13C' ? cursorPpm.toFixed(0) : cursorPpm.toFixed(2)} ppm`
            : 'δ — ppm'}
        </span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        className={`w-full h-auto select-none ${placementMode ? 'cursor-crosshair' : 'cursor-default'}`}
        onMouseMove={handleSvgMouseMove}
        onMouseLeave={() => setCursorPpm(null)}
        onClick={handleSvgClick}
        role="img"
        aria-label={`${nucleus === '1H' ? 'Proton' : 'Carbon-13'} NMR spectrum`}
        data-testid={`spectrum-svg-${nucleus}`}
      >
        {/* Optional A-Level Data Sheet shift bands with dedicated top label rail */}
        {overlayBands.map((band, idx) => {
          const xLeft = ppmToX(band.range[1]);
          const xRight = ppmToX(band.range[0]);
          const width = Math.max(4, xRight - xLeft);
          return (
            <g key={band.id}>
              <rect
                x={xLeft}
                y={PAD_T}
                width={width}
                height={PLOT_H}
                fill={idx % 2 === 0 ? '#EFF6FF' : '#F0FDF4'}
                fillOpacity={0.62}
              />
              <rect
                x={xLeft}
                y={PAD_T}
                width={width}
                height={18}
                fill={idx % 2 === 0 ? '#DBEAFE' : '#DCFCE7'}
                fillOpacity={0.85}
              />
              <text
                x={xLeft + width / 2}
                y={PAD_T + 12}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={600}
                fill="#334155"
                fontFamily="IBM Plex Mono, monospace"
              >
                {band.label}
              </text>
            </g>
          );
        })}

        {/* Vertical axis gridlines */}
        {ticks.map((t) => {
          const x = ppmToX(t);
          return (
            <g key={t}>
              <line
                x1={x}
                y1={PAD_T + bandRailHeight}
                x2={x}
                y2={BASELINE_Y}
                stroke={t === 0 ? '#CBD5E1' : '#F1F5F9'}
                strokeWidth={1}
              />
              <line
                x1={x}
                y1={BASELINE_Y}
                x2={x}
                y2={BASELINE_Y + 6}
                stroke="#64748B"
                strokeWidth={1.2}
              />
              <text
                x={x}
                y={BASELINE_Y + 19}
                textAnchor="middle"
                fontSize={11}
                fill="#475569"
                fontFamily="IBM Plex Mono, monospace"
              >
                {t}
              </text>
            </g>
          );
        })}

        {/* Baseline */}
        <line
          x1={PAD_L}
          y1={BASELINE_Y}
          x2={CHART_W - PAD_R}
          y2={BASELINE_Y}
          stroke="#334155"
          strokeWidth={1.5}
        />

        {/* Axis title */}
        <text
          x={CHART_W / 2}
          y={CHART_H - 6}
          textAnchor="middle"
          fontSize={11}
          fontWeight={500}
          fill="#475569"
          fontFamily="DM Sans, sans-serif"
        >
          Chemical shift, δ (ppm) — Downfield (left) to Upfield / TMS (right)
        </text>

        {/* TMS Reference peak at 0.0 ppm */}
        <g>
          <line
            x1={tmsX}
            y1={BASELINE_Y}
            x2={tmsX}
            y2={BASELINE_Y - 52}
            stroke="#64748B"
            strokeWidth={1.6}
            strokeDasharray="3 2"
          />
          <text
            x={tmsX}
            y={BASELINE_Y - 58}
            textAnchor="middle"
            fontSize={10}
            fontWeight={600}
            fill="#64748B"
            fontFamily="IBM Plex Mono, monospace"
          >
            TMS
          </text>
        </g>

        {/* Optional stepped integration curve */}
        {integrationPath && (
          <path
            d={integrationPath}
            fill="none"
            stroke="#94A3B8"
            strokeWidth={1.25}
            strokeDasharray="4 3"
          />
        )}

        {/* 1H NMR Peaks */}
        {!hideRealPeaks &&
          nucleus === '1H' &&
          protonPaths.map(({ peak, d, centerX, topY, hitWidth }) => {
            const isSelected = activePeakId === peak.id;
            const isDimmed = Boolean(activePeakId) && !isSelected;
            const isVanished = d2oShake && Boolean(peak.disappearsWithD2O);
            const labelBaseY = Math.max(PAD_T + bandRailHeight + 22, topY - 8);

            return (
              <g
                key={peak.id}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPeak(selectedPeakId === peak.id ? null : peak.id);
                }}
                onMouseEnter={() => onHoverPeak(peak.id)}
                onMouseLeave={() => onHoverPeak(null)}
                style={{
                  opacity: isVanished ? 0.32 : isDimmed ? 0.35 : 1,
                  transition: 'opacity 150ms ease',
                }}
              >
                {/* Invisible clickable column */}
                <rect
                  x={centerX - hitWidth / 2}
                  y={PAD_T + bandRailHeight}
                  width={hitWidth}
                  height={PLOT_H - bandRailHeight}
                  fill={isSelected ? peak.color : 'transparent'}
                  fillOpacity={isSelected ? 0.06 : 0}
                />

                {/* Peak trace */}
                <path
                  d={d}
                  fill="none"
                  stroke={isVanished ? '#D97706' : peak.color}
                  strokeWidth={isSelected ? 2.6 : 1.9}
                  strokeDasharray={isVanished ? '4 3' : undefined}
                  strokeLinejoin="round"
                  pointerEvents="none"
                />

                {/* Label & integration callout above peak */}
                <g transform={`translate(${centerX}, ${labelBaseY})`} pointerEvents="none">
                  {isVanished ? (
                    <text
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight={600}
                      fill="#B45309"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {peak.label} (D₂O gone)
                    </text>
                  ) : (
                    <>
                      <text
                        y={-12}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={700}
                        fill={peak.color}
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {peak.label} · {peak.integration}H
                      </text>
                      <text
                        y={0}
                        textAnchor="middle"
                        fontSize={9.5}
                        fill="#475569"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {peak.splitting[0]} ({formatProtonShiftShort(peak.chemicalShift)})
                      </text>
                    </>
                  )}
                </g>
              </g>
            );
          })}

        {/* 13C NMR Peaks (sharp single vertical lines) */}
        {!hideRealPeaks &&
          nucleus === '13C' &&
          molecule.carbonPeaks.map((peak: CarbonPeak, idx: number) => {
            const x = ppmToX(peak.chemicalShift);
            const isSelected = activePeakId === peak.id;
            const isDimmed = Boolean(activePeakId) && !isSelected;
            const isCarbonyl = peak.chemicalShift >= 160;
            const peakHeight = isCarbonyl
              ? maxPeakHeight * 0.72
              : maxPeakHeight * (0.85 + (idx % 2) * 0.1);
            const topY = BASELINE_Y - peakHeight;

            return (
              <g
                key={peak.id}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPeak(selectedPeakId === peak.id ? null : peak.id);
                }}
                onMouseEnter={() => onHoverPeak(peak.id)}
                onMouseLeave={() => onHoverPeak(null)}
                style={{
                  opacity: isDimmed ? 0.32 : 1,
                  transition: 'opacity 150ms ease',
                }}
              >
                <rect
                  x={x - 16}
                  y={PAD_T}
                  width={32}
                  height={PLOT_H}
                  fill={isSelected ? peak.color : 'transparent'}
                  fillOpacity={isSelected ? 0.08 : 0}
                />
                <line
                  x1={x}
                  y1={BASELINE_Y}
                  x2={x}
                  y2={topY}
                  stroke={peak.color}
                  strokeWidth={isSelected ? 3.2 : 2.2}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
                <circle
                  cx={x}
                  cy={topY}
                  r={isSelected ? 4 : 2.5}
                  fill={peak.color}
                  pointerEvents="none"
                />
                <text
                  x={x}
                  y={topY - 14}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={700}
                  fill={peak.color}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  pointerEvents="none"
                >
                  {peak.label}
                </text>
                <text
                  x={x}
                  y={topY - 3}
                  textAnchor="middle"
                  fontSize={9.5}
                  fill="#475569"
                  fontFamily="IBM Plex Mono, monospace"
                  pointerEvents="none"
                >
                  {peak.chemicalShift}
                </text>
              </g>
            );
          })}

        {/* Student-placed prediction markers (Place-the-Peak Challenge) */}
        {placedMarkers.map((marker) => {
          const x = ppmToX(marker.ppm);
          return (
            <g key={marker.id}>
              <line
                x1={x}
                y1={BASELINE_Y}
                x2={x}
                y2={PAD_T + 26}
                stroke={marker.color}
                strokeWidth={2.5}
                strokeDasharray="6 3"
              />
              <polygon
                points={`${x},${PAD_T + 26} ${x - 6},${PAD_T + 15} ${x + 6},${PAD_T + 15}`}
                fill={marker.color}
              />
              <text
                x={x}
                y={PAD_T + 10}
                textAnchor="middle"
                fontSize={10}
                fontWeight={700}
                fill={marker.color}
                fontFamily="IBM Plex Mono, monospace"
              >
                {marker.label} ({nucleus === '13C' ? marker.ppm.toFixed(0) : marker.ppm.toFixed(1)})
              </text>
            </g>
          );
        })}

        {/* Vertical live crosshair line */}
        {cursorPpm !== null && (
          <line
            x1={ppmToX(cursorPpm)}
            y1={PAD_T}
            x2={ppmToX(cursorPpm)}
            y2={BASELINE_Y}
            stroke="#1D4ED8"
            strokeWidth={1}
            strokeDasharray="3 3"
            strokeOpacity={0.5}
            pointerEvents="none"
          />
        )}
      </svg>
    </div>
  );
};
