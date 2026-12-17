import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { ExamBoard } from './chemistry/types';
import { ExplorerView } from './components/ExplorerView';
import { PredictorView } from './components/PredictorView';
import { QuizView } from './components/QuizView';
import { TheoryGuideView } from './components/TheoryGuideView';
import { DataBookletDrawer } from './components/DataBookletDrawer';

type ActiveView = 'explorer' | 'predictor' | 'quiz' | 'theory';

const NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'explorer', label: 'Explorer' },
  { id: 'predictor', label: 'Predictor' },
  { id: 'quiz', label: 'Exam Q&A' },
  { id: 'theory', label: 'Theory Guide' },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('explorer');
  const [examBoard, setExamBoard] = useState<ExamBoard>('AQA');
  const [dataBookletOpen, setDataBookletOpen] = useState(false);
  const [explorerMoleculeId, setExplorerMoleculeId] = useState<string>('ethanol');

  const handleJumpToMolecule = (moleculeId: string) => {
    setExplorerMoleculeId(moleculeId);
    setActiveView('explorer');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strictly 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element brand wordmark */}
          <a
            href="#explorer"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('explorer');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            SpectraLab NMR
          </a>

          {/* Zone 2: 4 clean single-line text nav links (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-blue-700 border-blue-700 font-semibold'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setDataBookletOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              Data Booklet
            </button>
          </div>
        </div>

        {/* Mobile Secondary Navigation Row (not sticky, single-line scrollable) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`py-1 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 ${
                  isActive
                    ? 'text-blue-700 border-blue-700'
                    : 'text-slate-600 border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Subtle Exam Spec Workspace Ribbon (below header, keeps top bar strictly clean) */}
      <div className="bg-slate-100/80 border-b border-slate-200">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-slate-600">
            UK A-Level Chemistry ¹H & ¹³C NMR Spectroscopy
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Specification:</span>
            <div
              role="group"
              aria-label="Exam board specification"
              className="inline-flex items-center gap-1"
            >
              {(['AQA', 'OCR A', 'Edexcel'] as ExamBoard[]).map((board) => (
                <button
                  key={board}
                  type="button"
                  onClick={() => setExamBoard(board)}
                  aria-pressed={examBoard === board}
                  className={`px-2.5 py-0.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    examBoard === board
                      ? 'bg-white text-blue-700 border border-slate-300 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  {board}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeView === 'explorer' && (
          <ExplorerView
            examBoard={examBoard}
            initialMoleculeId={explorerMoleculeId}
            onSelectMoleculeExternal={setExplorerMoleculeId}
          />
        )}
        {activeView === 'predictor' && <PredictorView examBoard={examBoard} />}
        {activeView === 'quiz' && (
          <QuizView
            examBoard={examBoard}
            onOpenDataBooklet={() => setDataBookletOpen(true)}
          />
        )}
        {activeView === 'theory' && (
          <TheoryGuideView onExploreMolecule={handleJumpToMolecule} />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            SpectraLab NMR · Aligned with AQA (7405), OCR A (H432) & Edexcel (9CH0) A-Level Chemistry
          </span>
          <button
            type="button"
            onClick={() => setDataBookletOpen(true)}
            className="text-slate-600 hover:text-slate-900 underline underline-offset-4"
          >
            View {examBoard} Chemical Shift Tables
          </button>
        </div>
      </footer>

      {/* Slide-over Data Booklet Drawer */}
      <DataBookletDrawer
        open={dataBookletOpen}
        onClose={() => setDataBookletOpen(false)}
        examBoard={examBoard}
        onChangeExamBoard={setExamBoard}
      />
    </div>
  );
}
