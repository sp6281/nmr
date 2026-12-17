import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  HelpCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { EXAM_QUESTIONS } from '../chemistry/questions';
import { getMoleculeById } from '../chemistry/molecules';
import { formatFormulaSubscripts } from '../chemistry/specData';
import { ExamBoard, QuestionTopic } from '../chemistry/types';
import { SpectrumChart } from './SpectrumChart';
import { MoleculeViewer } from './MoleculeViewer';

interface QuizViewProps {
  examBoard: ExamBoard;
  onOpenDataBooklet: () => void;
}

interface StoredQuizProgress {
  answers: Record<string, number>; // questionId -> selected option index
}

const STORAGE_KEY = 'spectralab-nmr-quiz-v1';

const TOPICS: Array<'All' | QuestionTopic> = [
  'All',
  '1H NMR',
  '13C NMR',
  'Splitting & Symmetry',
  'Theory & TMS / D2O',
];

export const QuizView: React.FC<QuizViewProps> = ({
  examBoard,
  onOpenDataBooklet,
}) => {
  const [topicFilter, setTopicFilter] = useState<'All' | QuestionTopic>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<
    'All' | 'AS / Year 1' | 'A2 / Year 2'
  >('All');

  const [submittedAnswers, setSubmittedAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredQuizProgress;
        if (parsed && typeof parsed.answers === 'object') {
          return parsed.answers;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return {};
  });

  const [draftSelection, setDraftSelection] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [d2oShake, setD2oShake] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    try {
      const payload: StoredQuizProgress = { answers: submittedAnswers };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [submittedAnswers]);

  const filteredQuestions = useMemo(() => {
    return EXAM_QUESTIONS.filter((q) => {
      if (topicFilter !== 'All' && q.topic !== topicFilter) return false;
      if (difficultyFilter !== 'All' && q.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [topicFilter, difficultyFilter]);

  const safeIndex = Math.min(activeIndex, Math.max(0, filteredQuestions.length - 1));
  const question = filteredQuestions[safeIndex] ?? null;

  const submittedOption = question ? submittedAnswers[question.id] : undefined;
  const isSubmitted = submittedOption !== undefined;
  const selectedOption = isSubmitted ? submittedOption : draftSelection;

  // Compute overall marks across all questions
  const totalStats = useMemo(() => {
    let earnedMarks = 0;
    let totalMarks = 0;
    let attempted = 0;
    let correctCount = 0;
    for (const q of EXAM_QUESTIONS) {
      totalMarks += q.marks;
      if (submittedAnswers[q.id] !== undefined) {
        attempted++;
        if (submittedAnswers[q.id] === q.correctIndex) {
          earnedMarks += q.marks;
          correctCount++;
        }
      }
    }
    return { earnedMarks, totalMarks, attempted, correctCount };
  }, [submittedAnswers]);

  const goToQuestion = (nextIdx: number) => {
    setActiveIndex(nextIdx);
    setDraftSelection(null);
    setShowHint(false);
    setD2oShake(false);
  };

  const handleSubmitAnswer = () => {
    if (!question || draftSelection === null) return;
    setSubmittedAnswers((prev) => ({ ...prev, [question.id]: draftSelection }));
  };

  const handleResetAll = () => {
    setSubmittedAnswers({});
    setDraftSelection(null);
    setShowHint(false);
    setD2oShake(false);
  };

  const linkedMolecule = question?.moleculeId
    ? getMoleculeById(question.moleculeId)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header & Score Summary */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            A-Level Exam Practice (Q&A)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Interactive specification questions with real spectra, D₂O tests, and exam-board mark scheme explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 shrink-0">
          <div className="text-right">
            <div className="text-xs text-slate-500">Marks Earned</div>
            <div
              className="text-xl font-mono font-bold text-slate-900 tabular-nums"
              data-testid="quiz-marks-readout"
            >
              {totalStats.earnedMarks} / {totalStats.totalMarks}
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
          <div className="text-right">
            <div className="text-xs text-slate-500">Completed</div>
            <div className="text-xl font-mono font-bold text-blue-700 tabular-nums">
              {totalStats.attempted} / {EXAM_QUESTIONS.length}
            </div>
          </div>
          {totalStats.attempted > 0 && (
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Progress
            </button>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter questions by topic"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              role="tab"
              aria-selected={topicFilter === topic}
              onClick={() => {
                setTopicFilter(topic);
                goToQuestion(0);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                topicFilter === topic
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {topic}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="quiz-diff-filter" className="text-xs font-medium text-slate-600">
            Level:
          </label>
          <select
            id="quiz-diff-filter"
            value={difficultyFilter}
            onChange={(e) => {
              setDifficultyFilter(
                e.target.value as 'All' | 'AS / Year 1' | 'A2 / Year 2'
              );
              goToQuestion(0);
            }}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800"
          >
            <option value="All">All Levels</option>
            <option value="AS / Year 1">AS / Year 1</option>
            <option value="A2 / Year 2">A2 / Year 2</option>
          </select>
        </div>
      </div>

      {!question ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-600">
          No questions match this filter combination. Try switching back to All topics or All levels.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start">
          {/* Question Navigator Sidebar */}
          <aside
            aria-label="Question list"
            className="bg-white border border-slate-200 rounded-lg overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-700">
              Questions ({filteredQuestions.length})
            </div>
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {filteredQuestions.map((q, idx) => {
                const isCurrent = idx === safeIndex;
                const ans = submittedAnswers[q.id];
                const isAnswered = ans !== undefined;
                const isRight = ans === q.correctIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => goToQuestion(idx)}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-start justify-between gap-2 ${
                      isCurrent ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-semibold truncate ${
                          isCurrent ? 'text-blue-700' : 'text-slate-800'
                        }`}
                      >
                        Q{idx + 1}. {q.title}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {q.topic} · {q.marks}m
                      </div>
                    </div>
                    {isAnswered && (
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          isRight ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                        aria-label={isRight ? 'Correct' : 'Incorrect'}
                      >
                        {isRight ? '✓' : '✗'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Question Stage */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5 min-w-0">
            {/* Question Metadata Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-800">
                  Question {safeIndex + 1} of {filteredQuestions.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>{question.topic}</span>
                <span aria-hidden="true">·</span>
                <span>{question.difficulty}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-medium text-slate-700">
                  [{question.marks} marks]
                </span>
              </div>

              <button
                type="button"
                onClick={onOpenDataBooklet}
                className="text-xs font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Open {examBoard} Data Booklet
              </button>
            </div>

            <div>
              <h2 className="text-xl font-bold text-slate-900">{question.title}</h2>
              <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                {question.prompt}
              </p>
            </div>

            {/* Embedded Interactive Spectrum & Optional Structure */}
            {linkedMolecule && question.nucleus && (
              <div className="space-y-3">
                {question.nucleus === '1H' && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      {question.hideMoleculeName
                        ? `Unknown compound · ${formatFormulaSubscripts(linkedMolecule.molecularFormula)}`
                        : `${linkedMolecule.name} (${formatFormulaSubscripts(linkedMolecule.condensedFormula)})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setD2oShake((v) => !v)}
                      aria-pressed={d2oShake}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        d2oShake
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                      {d2oShake ? 'D₂O Shake Active' : 'Test with D₂O Shake'}
                    </button>
                  </div>
                )}

                <SpectrumChart
                  molecule={linkedMolecule}
                  nucleus={question.nucleus}
                  examBoard={examBoard}
                  selectedPeakId={question.highlightPeakId ?? null}
                  hoveredPeakId={null}
                  onSelectPeak={() => {}}
                  onHoverPeak={() => {}}
                  d2oShake={d2oShake}
                  showIntegration={true}
                />

                {question.showMoleculeStructure && (
                  <div className="max-w-lg mx-auto">
                    <MoleculeViewer
                      molecule={linkedMolecule}
                      nucleus={question.nucleus}
                      selectedPeakId={question.highlightPeakId ?? null}
                      hoveredPeakId={null}
                      onSelectPeak={() => {}}
                      onHoverPeak={() => {}}
                      d2oShake={d2oShake}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Answer Choices */}
            <fieldset className="space-y-2.5">
              <legend className="sr-only">Select your answer</legend>
              {question.options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isPicked = selectedOption === idx;
                const isCorrectOpt = idx === question.correctIndex;

                let stateClasses =
                  'bg-white border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-50';
                if (isSubmitted) {
                  if (isCorrectOpt) {
                    stateClasses =
                      'bg-emerald-50 border-emerald-400 text-emerald-950';
                  } else if (isPicked && !isCorrectOpt) {
                    stateClasses = 'bg-rose-50 border-rose-400 text-rose-950';
                  } else {
                    stateClasses = 'bg-slate-50/50 border-slate-200 text-slate-500';
                  }
                } else if (isPicked) {
                  stateClasses = 'bg-blue-50 border-blue-600 text-blue-950';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSubmitted}
                    onClick={() => setDraftSelection(idx)}
                    aria-pressed={isPicked}
                    className={`w-full text-left px-4 py-3.5 rounded-lg border transition-colors flex items-start gap-3 ${stateClasses}`}
                  >
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded text-xs font-mono font-bold shrink-0 mt-0.5 ${
                        isSubmitted && isCorrectOpt
                          ? 'bg-emerald-600 text-white'
                          : isSubmitted && isPicked && !isCorrectOpt
                          ? 'bg-rose-600 text-white'
                          : isPicked
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="text-sm leading-relaxed flex-1">{opt}</span>
                    {isSubmitted && isCorrectOpt && (
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    {isSubmitted && isPicked && !isCorrectOpt && (
                      <XCircle
                        className="w-5 h-5 text-rose-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </fieldset>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2">
                {!isSubmitted ? (
                  <>
                    <button
                      type="button"
                      disabled={draftSelection === null}
                      onClick={handleSubmitAnswer}
                      className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      Check Answer
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHint((v) => !v)}
                      aria-expanded={showHint}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
                    >
                      <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      {showHint ? 'Hide Hint' : 'Show Hint'}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedAnswers((prev) => {
                        const copy = { ...prev };
                        delete copy[question.id];
                        return copy;
                      });
                      setDraftSelection(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Try Again
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => goToQuestion(safeIndex - 1)}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-md whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safeIndex >= filteredQuestions.length - 1}
                  onClick={() => goToQuestion(safeIndex + 1)}
                  className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-md whitespace-nowrap shrink-0"
                >
                  Next Question
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Hint Callout */}
            {showHint && !isSubmitted && (
              <div className="p-4 rounded-lg bg-blue-50/70 border border-blue-200 text-xs text-blue-950">
                <strong>Hint:</strong> {question.hint}
              </div>
            )}

            {/* Mark Scheme Explanation */}
            {isSubmitted && (
              <div
                role="status"
                data-testid="mark-scheme-panel"
                className={`p-5 rounded-lg border space-y-3 ${
                  submittedOption === question.correctIndex
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold text-slate-900">
                    {submittedOption === question.correctIndex
                      ? `Correct — ${question.marks}/${question.marks} marks awarded`
                      : `Incorrect — 0/${question.marks} marks (Correct option: ${String.fromCharCode(65 + question.correctIndex)})`}
                  </div>
                  <span className="text-xs font-mono text-slate-600">
                    {question.dataSheetRef}
                  </span>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-1.5">
                    A-Level Mark Scheme Breakdown
                  </div>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                    {question.markScheme.map((pt, i) => (
                      <li key={i} className="leading-relaxed">
                        {pt}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
