import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  CARBON_DATA_SHEET,
  EXAM_BOARD_META,
  PROTON_DATA_SHEET,
} from '../chemistry/specData';
import { ExamBoard, NucleusType } from '../chemistry/types';

interface DataBookletDrawerProps {
  open: boolean;
  onClose: () => void;
  examBoard: ExamBoard;
  onChangeExamBoard: (board: ExamBoard) => void;
}

export const DataBookletDrawer: React.FC<DataBookletDrawerProps> = ({
  open,
  onClose,
  examBoard,
  onChangeExamBoard,
}) => {
  const [nucleus, setNucleus] = useState<NucleusType>('1H');
  const [query, setQuery] = useState('');

  const entries = useMemo(() => {
    const list = nucleus === '1H' ? PROTON_DATA_SHEET : CARBON_DATA_SHEET;
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (e) =>
        e.bondEnvironment.toLowerCase().includes(q) ||
        e.structuralNotation.toLowerCase().includes(q) ||
        e.exampleGroup.toLowerCase().includes(q)
    );
  }, [nucleus, query]);

  if (!open) return null;

  const maxScale = nucleus === '1H' ? 12 : 220;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-label="A-Level Chemistry NMR Data Booklet"
    >
      {/* Backdrop click closes */}
      <div className="flex-1" onClick={onClose} aria-hidden="true" />

      <div className="w-full max-w-2xl bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              A-Level NMR Data Booklet
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {EXAM_BOARD_META[examBoard].bookletTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Data Booklet"
            className="p-2 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Exam Board & Nucleus Controls */}
        <div className="px-6 py-3.5 border-b border-slate-200 bg-slate-50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Exam Board Selector */}
            <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
              {(['AQA', 'OCR A', 'Edexcel'] as ExamBoard[]).map((board) => (
                <button
                  key={board}
                  type="button"
                  onClick={() => onChangeExamBoard(board)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    examBoard === board
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {board}
                </button>
              ))}
            </div>

            {/* Nucleus Switch */}
            <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
              <button
                type="button"
                onClick={() => setNucleus('1H')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  nucleus === '1H'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ¹H Shift Table
              </button>
              <button
                type="button"
                onClick={() => setNucleus('13C')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  nucleus === '13C'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ¹³C Shift Table
              </button>
            </div>
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by bond or functional group (e.g. ester, C=O, OH, aromatic)..."
              aria-label="Filter data booklet chemical shifts"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Table Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-3 flex items-center justify-between text-[11px] font-mono text-slate-500">
            <span>Downfield ({maxScale} ppm)</span>
            <span>Visual δ position bar</span>
            <span>Upfield (0 ppm, TMS)</span>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {entries.map((entry) => {
              const [lo, hi] = entry.ranges[examBoard];
              // Right-to-left NMR bar (high ppm on left, 0 on right)
              const leftPct = Math.max(0, ((maxScale - hi) / maxScale) * 100);
              const widthPct = Math.max(
                1.5,
                ((hi - lo) / maxScale) * 100
              );

              return (
                <div
                  key={entry.id}
                  className="p-3.5 bg-white hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {entry.bondEnvironment}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        <span className="font-mono text-slate-700">
                          {entry.structuralNotation}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{entry.exampleGroup}</span>
                        {entry.disappearsWithD2O && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-amber-700 font-medium">
                              Disappears with D₂O
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="font-mono text-sm font-semibold text-blue-700 tabular-nums shrink-0">
                      {lo === hi ? `${lo.toFixed(1)}` : `${lo}–${hi}`} ppm
                    </div>
                  </div>

                  {/* Mini visual NMR scale bar */}
                  <div className="mt-2.5 h-2 w-full bg-slate-100 rounded-xs relative overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 bg-blue-600 rounded-xs"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                      }}
                    />
                  </div>

                  {entry.notes && (
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      {entry.notes}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
