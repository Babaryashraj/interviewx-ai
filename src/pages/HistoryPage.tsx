import { useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Loader2, Play, Search } from 'lucide-react';
import FeedbackPanel from '../components/FeedbackPanel.tsx';
import { useInterviewContext } from '../context/InterviewContext.tsx';
import {
  extractApiError,
  getInterviewDetailApi,
  type InterviewSession,
} from '../services/api.ts';
import {
  DIFFICULTIES,
  INTERVIEW_CATEGORIES,
  formatDuration,
  formatShortDate,
  getScoreTone,
} from '../utils/constants.ts';

export default function HistoryPage() {
  const { history, loadingData, launchInterviewFromDashboard } = useInterviewContext();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');

  const [selectedDetail, setSelectedDetail] = useState<InterviewSession | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (difficultyFilter !== 'All' && item.difficulty !== difficultyFilter) return false;
      if (q && !item.category.toLowerCase().includes(q) && !item.difficulty.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [history, searchQuery, categoryFilter, difficultyFilter]);

  const handleOpenDetail = async (sessionId: string) => {
    setLoadingDetail(true);
    setDetailError(null);
    try {
      const res = await getInterviewDetailApi(sessionId);
      setSelectedDetail(res.session);
    } catch (error) {
      setDetailError(extractApiError(error));
    } finally {
      setLoadingDetail(false);
    }
  };

  if (selectedDetail) {
    const tone = getScoreTone(selectedDetail.overallScore);
    const evaluatedCount = selectedDetail.questions.filter((q) => q.evaluation !== null).length;

    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
        <button
          type="button"
          onClick={() => setSelectedDetail(null)}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Interview History</span>
        </button>

        <section className="rounded-2xl border border-slate-800 bg-[#0B1120] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div>
              <p className="text-xs text-slate-400">
                <span>{selectedDetail.difficulty}</span>
                <span className="mx-2 text-slate-600">·</span>
                <span>{formatShortDate(selectedDetail.startedAt)}</span>
                <span className="mx-2 text-slate-600">·</span>
                <span className="font-mono tabular-nums">
                  {formatDuration(selectedDetail.actualDurationSeconds)}
                </span>
              </p>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-white">
                {selectedDetail.category}
              </h1>
            </div>

            <div className="text-right">
              <p className="text-xs text-slate-400">Overall Score</p>
              <p className={`mt-1 font-mono text-3xl font-semibold tabular-nums ${tone.textClass}`}>
                {selectedDetail.overallScore.toFixed(1)}
                <span className="text-base text-slate-500 font-normal">/10</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-400">Technical Accuracy</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                {selectedDetail.averageBreakdown.technicalAccuracy.toFixed(1)}/10
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Conceptual Understanding</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                {selectedDetail.averageBreakdown.conceptualUnderstanding.toFixed(1)}/10
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Communication</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                {selectedDetail.averageBreakdown.communication.toFixed(1)}/10
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Questions Answered</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                {evaluatedCount} / {selectedDetail.questions.length}
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-white">
            Questions & Detailed AI Feedback
          </h2>

          {selectedDetail.questions.map((q) => (
            <div key={q.questionNumber}>
              {q.evaluation ? (
                <FeedbackPanel
                  questionText={`Q${q.questionNumber}. ${q.questionText}`}
                  candidateAnswer={q.candidateAnswer}
                  evaluation={q.evaluation}
                  onNextQuestion={() => {}}
                  onAskFollowUp={() => {}}
                  onEndInterview={() => {}}
                  loadingNext={false}
                  readOnly
                />
              ) : (
                <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5 text-sm">
                  <p className="font-medium text-slate-200">
                    Q{q.questionNumber}. {q.questionText}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    {q.skipped ? 'Skipped during interview' : 'Unanswered'}
                  </p>
                </div>
              )}
            </div>
          ))}
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-white">
            Interview History
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Review past interview sessions, candidate answers, rubric scores, and model solutions.
          </p>
        </div>

        <p className="text-xs font-mono tabular-nums text-slate-400">
          {filteredHistory.length} {filteredHistory.length === 1 ? 'session' : 'sessions'}
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by topic or difficulty..."
            className="w-full rounded-lg border border-slate-800 bg-[#0B1120] py-2.5 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
        >
          <option value="All">All Categories</option>
          {INTERVIEW_CATEGORIES.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by difficulty"
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
        >
          <option value="All">All Difficulties</option>
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {detailError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
          {detailError}
        </div>
      )}

      {loadingData ? (
        <div className="space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-20 rounded-xl border border-slate-800/80 bg-[#0B1120] animate-pulse"
            />
          ))}
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1120] px-6 py-16 text-center space-y-4">
          <h2 className="font-display text-xl font-semibold text-white">
            No interview sessions recorded yet
          </h2>
          <p className="mx-auto max-w-md text-sm text-slate-400">
            Complete a practice session in the AI Voice Interview Room and your full transcript, scores, and ideal answers will be saved here.
          </p>
          <button
            type="button"
            onClick={launchInterviewFromDashboard}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-indigo-500 hover:to-blue-500 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Start First Interview</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#0B1120] divide-y divide-slate-800/80">
          {filteredHistory.map((session) => {
            const tone = getScoreTone(session.overallScore);
            return (
              <button
                key={session.sessionId}
                type="button"
                onClick={() => handleOpenDetail(session.sessionId)}
                disabled={loadingDetail}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#10192E] focus-visible:outline-none focus-visible:bg-[#10192E] cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-display text-base font-semibold text-white truncate">
                    {session.category}
                  </p>
                  <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>{session.difficulty}</span>
                    <span className="text-slate-600">·</span>
                    <span>{formatShortDate(session.startedAt)}</span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono tabular-nums">
                      {formatDuration(session.actualDurationSeconds)}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono tabular-nums">
                      {session.answeredQuestions} answered
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="capitalize">
                      {session.status === 'completed' ? 'Completed' : 'In progress'}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className={`font-mono text-lg font-semibold tabular-nums ${tone.textClass}`}>
                      {session.answeredQuestions > 0
                        ? `${session.overallScore.toFixed(1)}/10`
                        : '—'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {session.answeredQuestions > 0 ? tone.label : 'Unscored'}
                    </p>
                  </div>
                  {loadingDetail ? (
                    <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-500" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </main>
  );
}
