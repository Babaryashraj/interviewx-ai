import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CornerDownRight,
  Lightbulb,
  XCircle,
} from 'lucide-react';
import type { EvaluationFeedback } from '../services/api.ts';
import { getScoreTone } from '../utils/constants.ts';

interface FeedbackPanelProps {
  questionText: string;
  candidateAnswer: string;
  evaluation: EvaluationFeedback;
  onNextQuestion: () => void;
  onAskFollowUp: () => void;
  onEndInterview: () => void;
  loadingNext: boolean;
  readOnly?: boolean;
}

const RUBRIC_ITEMS: { key: keyof EvaluationFeedback['scores']; label: string }[] = [
  { key: 'technicalAccuracy', label: 'Technical Accuracy' },
  { key: 'conceptualUnderstanding', label: 'Conceptual Understanding' },
  { key: 'communication', label: 'Communication' },
  { key: 'completeness', label: 'Completeness' },
];

export default function FeedbackPanel({
  questionText,
  candidateAnswer,
  evaluation,
  onNextQuestion,
  onAskFollowUp,
  onEndInterview,
  loadingNext,
  readOnly = false,
}: FeedbackPanelProps) {
  const tone = getScoreTone(evaluation.overallScore);

  return (
    <section
      aria-label="AI Answer Evaluation"
      className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 space-y-6"
    >
      {/* Header row with Overall Score */}
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <h3 className="font-display text-lg font-semibold text-white">
            Answer Evaluation
          </h3>
          <p className="mt-1 text-sm text-slate-400">
            {evaluation.spokenSummary || 'Detailed technical rubric assessment for your response.'}
          </p>
        </div>

        <div className="flex items-baseline gap-2.5 shrink-0">
          <span className={`font-mono text-3xl font-semibold tabular-nums ${tone.textClass}`}>
            {evaluation.overallScore.toFixed(1)}
            <span className="text-base font-normal text-slate-500">/10</span>
          </span>
          <span className={`text-xs font-medium ${tone.textClass}`}>
            {tone.label}
          </span>
        </div>
      </div>

      {/* Question & Candidate Answer summary in readOnly / review or quick check */}
      {readOnly && (
        <div className="space-y-3 border-b border-slate-800/80 pb-5 text-sm">
          <div>
            <p className="text-xs font-medium text-slate-400">Question</p>
            <p className="mt-1 text-slate-100 leading-relaxed">{questionText}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">Candidate Answer</p>
            <p className="mt-1 text-slate-300 leading-relaxed whitespace-pre-wrap">
              {candidateAnswer}
            </p>
          </div>
        </div>
      )}

      {/* 4-Dimension Rubric Bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {RUBRIC_ITEMS.map(({ key, label }) => {
          const val = evaluation.scores[key];
          const itemTone = getScoreTone(val);
          return (
            <div key={key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">{label}</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {val.toFixed(1)}/10
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  style={{ width: `${Math.min(100, Math.max(0, val * 10))}%` }}
                  className={`h-full rounded-full transition-all duration-300 ${itemTone.barClass}`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Feedback Lists separated by subtle dividers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-slate-800/80 pt-5">
        {/* Correct */}
        <div>
          <h4 className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>What Was Correct</span>
          </h4>
          {evaluation.correct.length > 0 ? (
            <ul className="mt-2.5 space-y-2 text-sm text-slate-300 leading-relaxed">
              {evaluation.correct.map((point, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="text-emerald-500/80 select-none">•</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              No technically accurate points were identified in this response.
            </p>
          )}
        </div>

        {/* Missing */}
        <div>
          <h4 className="flex items-center gap-2 text-sm font-semibold text-amber-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>What Was Missing</span>
          </h4>
          {evaluation.missing.length > 0 ? (
            <ul className="mt-2.5 space-y-2 text-sm text-slate-300 leading-relaxed">
              {evaluation.missing.map((point, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="text-amber-500/80 select-none">•</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              All core concepts were covered.
            </p>
          )}
        </div>

        {/* Incorrect (if any) */}
        {evaluation.incorrect.length > 0 && (
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold text-rose-400">
              <XCircle className="h-4 w-4 shrink-0" />
              <span>Incorrect Statements</span>
            </h4>
            <ul className="mt-2.5 space-y-2 text-sm text-slate-300 leading-relaxed">
              {evaluation.incorrect.map((point, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="text-rose-500/80 select-none">•</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* How to Improve */}
        {evaluation.howToImprove.length > 0 && (
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold text-sky-400">
              <Lightbulb className="h-4 w-4 shrink-0" />
              <span>How to Improve</span>
            </h4>
            <ul className="mt-2.5 space-y-2 text-sm text-slate-300 leading-relaxed">
              {evaluation.howToImprove.map((point, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="text-sky-500/80 select-none">•</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Ideal Interview-Ready Answer */}
      <div className="border-t border-slate-800/80 pt-5">
        <h4 className="text-sm font-semibold text-white">
          Ideal Interview-Ready Answer
        </h4>
        <p className="mt-2 text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
          {evaluation.idealAnswer}
        </p>
      </div>

      {/* Suggested Follow-Up Question */}
      {evaluation.followUpQuestion && (
        <div className="border-t border-slate-800/80 pt-5">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
            <CornerDownRight className="h-4 w-4 shrink-0" />
            <span>Possible Follow-Up Question</span>
          </h4>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            {evaluation.followUpQuestion}
          </p>
        </div>
      )}

      {/* Action Buttons (live interview mode) */}
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-5">
          <button
            type="button"
            onClick={onEndInterview}
            disabled={loadingNext}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            End Interview
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {evaluation.followUpQuestion && (
              <button
                type="button"
                onClick={onAskFollowUp}
                disabled={loadingNext}
                className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-sm font-medium text-indigo-200 transition-colors hover:bg-indigo-500/20 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ask Follow-Up
              </button>
            )}
            <button
              type="button"
              onClick={onNextQuestion}
              disabled={loadingNext}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition-all hover:from-indigo-500 hover:to-blue-500 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{loadingNext ? 'Preparing Next...' : 'Next Question'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
