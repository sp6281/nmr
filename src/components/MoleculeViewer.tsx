import React, { useMemo } from 'react';
import { AtomNode, BondEdge, MoleculeData, NucleusType } from '../chemistry/types';

interface MoleculeViewerProps {
  molecule: MoleculeData;
  nucleus: NucleusType;
  selectedPeakId: string | null;
  hoveredPeakId: string | null;
  onSelectPeak: (peakId: string | null) => void;
  onHoverPeak: (peakId: string | null) => void;
  d2oShake?: boolean;
  showEnvBadges?: boolean;
  hideTitle?: boolean;
}

const ELEMENT_TEXT_COLOR: Record<AtomNode['element'], string> = {
  C: '#0F172A',
  H: '#334155',
  O: '#B91C1C',
  N: '#1D4ED8',
  Cl: '#047857',
  Br: '#9A3412',
};

export const MoleculeViewer: React.FC<MoleculeViewerProps> = ({
  molecule,
  nucleus,
  selectedPeakId,
  hoveredPeakId,
  onSelectPeak,
  onHoverPeak,
  d2oShake = false,
  showEnvBadges = true,
}) => {
  const activePeakId = hoveredPeakId ?? selectedPeakId;

  const atomsById = useMemo(
    () => new Map(molecule.atoms.map((a) => [a.id, a])),
    [molecule.atoms]
  );

  const peaks = nucleus === '1H' ? molecule.protonPeaks : molecule.carbonPeaks;

  const peakById = useMemo(
    () => new Map(peaks.map((p) => [p.id, p])),
    [peaks]
  );

  // Map each bond ID to the peak(s) it belongs to (primary or deshielding)
  const bondPeakLookup = useMemo(() => {
    const primary = new Map<string, string>();
    const deshielding = new Map<string, string[]>();
    for (const p of peaks) {
      for (const bid of p.bondIds) {
        if (!primary.has(bid)) primary.set(bid, p.id);
      }
      if ('deshieldingBondIds' in p && p.deshieldingBondIds) {
        for (const dbid of p.deshieldingBondIds) {
          const arr = deshielding.get(dbid) ?? [];
          arr.push(p.id);
          deshielding.set(dbid, arr);
        }
      }
    }
    return { primary, deshielding };
  }, [peaks]);

  // Identify aromatic ring centers for drawing inner delocalised circle
  const aromaticCenter = useMemo(() => {
    const aroBonds = molecule.bonds.filter((b) => b.order === 'aromatic');
    if (aroBonds.length < 6) return null;
    const ringAtomIds = new Set<string>();
    aroBonds.forEach((b) => {
      ringAtomIds.add(b.from);
      ringAtomIds.add(b.to);
    });
    const ringAtoms = Array.from(ringAtomIds)
      .map((id) => atomsById.get(id))
      .filter((a): a is AtomNode => Boolean(a));
    if (ringAtoms.length < 6) return null;
    const cx = ringAtoms.reduce((s, a) => s + a.x, 0) / ringAtoms.length;
    const cy = ringAtoms.reduce((s, a) => s + a.y, 0) / ringAtoms.length;
    const avgR =
      ringAtoms.reduce((s, a) => s + Math.hypot(a.x - cx, a.y - cy), 0) / ringAtoms.length;
    return { cx, cy, r: avgR * 0.56 };
  }, [molecule.bonds, atomsById]);

  const activePeak = activePeakId ? peakById.get(activePeakId) : undefined;
  const activeAtomSet = new Set(activePeak?.atomIds ?? []);
  const activeBondSet = new Set(activePeak?.bondIds ?? []);
  const activeDeshieldSet = new Set(
    activePeak && 'deshieldingBondIds' in activePeak
      ? activePeak.deshieldingBondIds ?? []
      : []
  );

  // Determine which H atoms are exchanged with D when D2O shake is on
  const labileAtomIds = useMemo(() => {
    if (!d2oShake || nucleus !== '1H') return new Set<string>();
    const ids = new Set<string>();
    for (const p of molecule.protonPeaks) {
      if (p.disappearsWithD2O) {
        p.atomIds.forEach((id) => ids.add(id));
      }
    }
    return ids;
  }, [d2oShake, nucleus, molecule.protonPeaks]);

  const renderBondLines = (bond: BondEdge) => {
    const a1 = atomsById.get(bond.from);
    const a2 = atomsById.get(bond.to);
    if (!a1 || !a2) return null;

    const dx = a2.x - a1.x;
    const dy = a2.y - a1.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    // Perpendicular vector
    const px = -uy;
    const py = ux;

    // Shorten endpoints so lines stop cleanly around atom labels
    const trim = 15;
    const x1 = a1.x + ux * trim;
    const y1 = a1.y + uy * trim;
    const x2 = a2.x - ux * trim;
    const y2 = a2.y - uy * trim;

    const isPrimaryHighlighted = activeBondSet.has(bond.id);
    const isDeshieldHighlighted = !isPrimaryHighlighted && activeDeshieldSet.has(bond.id);

    const ownerPeakId =
      bondPeakLookup.primary.get(bond.id) ??
      bondPeakLookup.deshielding.get(bond.id)?.[0] ??
      null;
    const ownerPeak = ownerPeakId ? peakById.get(ownerPeakId) : undefined;

    const strokeColor = isPrimaryHighlighted
      ? activePeak?.color ?? '#1D4ED8'
      : isDeshieldHighlighted
      ? '#D97706'
      : activePeakId
      ? '#CBD5E1'
      : ownerPeak
      ? '#64748B'
      : '#94A3B8';

    const strokeWidth = isPrimaryHighlighted ? 4 : isDeshieldHighlighted ? 3.2 : 2;
    const strokeDash = isDeshieldHighlighted ? '5 4' : undefined;

    const handleInteract = () => {
      if (ownerPeakId) {
        onSelectPeak(selectedPeakId === ownerPeakId ? null : ownerPeakId);
      }
    };

    const drawLines = () => {
      if (bond.order === 2) {
        const off = 3.2;
        return (
          <>
            <line
              x1={x1 + px * off}
              y1={y1 + py * off}
              x2={x2 + px * off}
              y2={y2 + py * off}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={strokeDash}
              strokeLinecap="round"
            />
            <line
              x1={x1 - px * off}
              y1={y1 - py * off}
              x2={x2 - px * off}
              y2={y2 - py * off}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={strokeDash}
              strokeLinecap="round"
            />
          </>
        );
      }
      if (bond.order === 3) {
        const off = 4.2;
        return (
          <>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <line
              x1={x1 + px * off}
              y1={y1 + py * off}
              x2={x2 + px * off}
              y2={y2 + py * off}
              stroke={strokeColor}
              strokeWidth={strokeWidth * 0.85}
              strokeLinecap="round"
            />
            <line
              x1={x1 - px * off}
              y1={y1 - py * off}
              x2={x2 - px * off}
              y2={y2 - py * off}
              stroke={strokeColor}
              strokeWidth={strokeWidth * 0.85}
              strokeLinecap="round"
            />
          </>
        );
      }
      return (
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={strokeDash}
          strokeLinecap="round"
        />
      );
    };

    return (
      <g
        key={bond.id}
        className={ownerPeakId ? 'cursor-pointer transition-opacity duration-150' : ''}
        onClick={handleInteract}
        onMouseEnter={() => ownerPeakId && onHoverPeak(ownerPeakId)}
        onMouseLeave={() => onHoverPeak(null)}
      >
        {/* Glow backdrop for highlighted bond */}
        {(isPrimaryHighlighted || isDeshieldHighlighted) && (
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={isPrimaryHighlighted ? activePeak?.color ?? '#1D4ED8' : '#F59E0B'}
            strokeWidth={11}
            strokeOpacity={0.18}
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}
        {/* Wide invisible hit target for effortless clicking */}
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={18} />
        <g pointerEvents="none">{drawLines()}</g>
      </g>
    );
  };

  return (
    <div className="flex flex-col w-full h-full bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div className="relative flex-1 min-h-[210px] flex items-center justify-center overflow-hidden p-2">
        <svg
          viewBox={`0 0 ${molecule.viewBox.width} ${molecule.viewBox.height}`}
          className="w-full h-full max-h-[310px] select-none"
          role="img"
          aria-label={`Interactive displayed structural formula of ${molecule.name}`}
          data-testid="molecule-svg"
        >
          {/* Subtle lab grid dots */}
          <defs>
            <pattern
              id="mol-grid"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="12" cy="12" r="0.7" fill="#E2E8F0" />
            </pattern>
          </defs>
          <rect
            x="0"
            y="0"
            width={molecule.viewBox.width}
            height={molecule.viewBox.height}
            fill="url(#mol-grid)"
          />

          {/* Delocalised aromatic ring circle if present */}
          {aromaticCenter && (
            <circle
              cx={aromaticCenter.cx}
              cy={aromaticCenter.cy}
              r={aromaticCenter.r}
              fill="none"
              stroke="#94A3B8"
              strokeWidth={1.75}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}

          {/* Bonds */}
          {molecule.bonds.map(renderBondLines)}

          {/* Atoms */}
          {molecule.atoms.map((atom) => {
            const envId = nucleus === '1H' ? atom.hEnvId : atom.cEnvId;
            const envPeak = envId ? peakById.get(envId) : undefined;
            const isHighlighted = activeAtomSet.has(atom.id);
            const isDimmed = Boolean(activePeakId) && !isHighlighted && Boolean(envId);
            const isExchangedD = labileAtomIds.has(atom.id);

            const circleFill = isExchangedD
              ? '#FEF3C7'
              : isHighlighted && envPeak
              ? envPeak.color
              : envPeak && !activePeakId
              ? `${envPeak.color}16`
              : '#FFFFFF';

            const circleStroke = isExchangedD
              ? '#D97706'
              : isHighlighted && envPeak
              ? envPeak.color
              : envPeak
              ? envPeak.color
              : 'transparent';

            const textFill = isExchangedD
              ? '#92400E'
              : isHighlighted
              ? '#FFFFFF'
              : ELEMENT_TEXT_COLOR[atom.element];

            const radius = atom.element === 'H' ? 12 : 13.5;

            return (
              <g
                key={atom.id}
                transform={`translate(${atom.x}, ${atom.y})`}
                className={envId ? 'cursor-pointer' : ''}
                style={{ opacity: isDimmed ? 0.35 : 1, transition: 'opacity 150ms ease' }}
                onClick={() =>
                  envId && onSelectPeak(selectedPeakId === envId ? null : envId)
                }
                onMouseEnter={() => envId && onHoverPeak(envId)}
                onMouseLeave={() => onHoverPeak(null)}
              >
                {isHighlighted && envPeak && (
                  <circle
                    r={radius + 5}
                    fill={envPeak.color}
                    fillOpacity={0.18}
                    pointerEvents="none"
                  />
                )}
                <circle
                  r={radius}
                  fill={circleFill}
                  stroke={circleStroke}
                  strokeWidth={isHighlighted ? 2 : envPeak ? 1.5 : 0}
                  strokeDasharray={isExchangedD ? '2.5 2' : undefined}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={textFill}
                  fontSize={atom.element === 'Cl' || atom.element === 'Br' ? 12 : 13.5}
                  fontWeight={isHighlighted || atom.element !== 'H' ? 700 : 600}
                  fontFamily="IBM Plex Mono, monospace"
                  pointerEvents="none"
                >
                  {isExchangedD ? 'D' : atom.element}
                </text>

                {/* Small environment letter badge next to relevant atoms */}
                {showEnvBadges && envPeak && !isExchangedD && (
                  <g
                    transform={`translate(${radius * 0.82}, ${-radius * 0.82})`}
                    pointerEvents="none"
                  >
                    <circle
                      r={6.5}
                      fill={envPeak.color}
                      stroke="#FFFFFF"
                      strokeWidth={1.2}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#FFFFFF"
                      fontSize={8}
                      fontWeight={700}
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {envPeak.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Fixed-height single-line legend footer — never wraps or shifts layout */}
      <div className="h-9 px-3 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between gap-3 text-[11px] text-slate-500 shrink-0 min-w-0">
        <span className="truncate min-w-0">
          {activePeak ? (
            <span className="font-mono text-slate-700">
              Env {activePeak.label}: {activePeak.bondType}
              {activeDeshieldSet.size > 0 ? ' · Dashed amber = deshielding bond' : ''}
            </span>
          ) : (
            'Hover or click any atom or bond to highlight its peak'
          )}
        </span>
        <span className="text-[10px] font-mono text-slate-400 shrink-0 whitespace-nowrap">
          {nucleus === '1H' ? '¹H environments' : '¹³C environments'}
        </span>
      </div>
    </div>
  );
};
