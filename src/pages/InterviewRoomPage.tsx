import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Send,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import FeedbackPanel from '../components/FeedbackPanel.tsx';
import VoiceOrb, { type OrbState } from '../components/VoiceOrb.tsx';
import { useInterviewContext } from '../context/InterviewContext.tsx';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.ts';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis.ts';
import {
  endInterviewApi,
  evaluateAnswerApi,
  extractApiError,
  nextQuestionApi,
  startInterviewApi,
  type EvaluationFeedback,
  type InterviewQuestion,
  type InterviewSession,
} from '../services/api.ts';
import {
  DIFFICULTIES,
  DURATIONS,
  INTERVIEW_CATEGORIES,
  formatDuration,
  getScoreTone,
} from '../utils/constants.ts';

export default function InterviewRoomPage() {
  const {
    selectedCategory,
    setSelectedCategory,
    selectedDifficulty,
    setSelectedDifficulty,
    selectedDuration,
    setSelectedDuration,
    activeSession,
    setActiveSession,
    refreshData,
    autoStartRequested,
    setAutoStartRequested,
    setView,
  } = useInterviewContext();

  const [answerText, setAnswerText] = useState('');
  const [interviewerNote, setInterviewerNote] = useState('');
  const [latestEvaluation, setLatestEvaluation] = useState<EvaluationFeedback | null>(null);
  const [completedSession, setCompletedSession] = useState<InterviewSession | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [autoAdvanceEnabled, setAutoAdvanceEnabled] = useState(false);

  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startGuardRef = useRef(false);

  const speechSynth = useSpeechSynthesis();

  const handleFinalTranscript = useCallback((chunk: string) => {
    setAnswerText((prev) => {
      const trimmedPrev = prev.trimEnd();
      return trimmedPrev ? `${trimmedPrev} ${chunk}` : chunk;
    });
  }, []);

  const speechRec = useSpeechRecognition({
    onFinalTranscript: handleFinalTranscript,
  });

  const currentQuestion: InterviewQuestion | null = useMemo(() => {
    if (!activeSession || activeSession.questions.length === 0) return null;
    return activeSession.questions[activeSession.questions.length - 1];
  }, [activeSession]);

  // Keep latestEvaluation synced if returning to an active session
  useEffect(() => {
    if (currentQuestion?.evaluation) {
      setLatestEvaluation(currentQuestion.evaluation);
    }
  }, [currentQuestion]);

  // Clear auto-advance timer on cleanup
  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearAutoAdvance();
  }, [clearAutoAdvance]);

  // Session elapsed timer
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'in_progress') {
      return;
    }

    const startedMs = new Date(activeSession.startedAt).getTime();
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((Date.now() - startedMs) / 1000));
      setElapsedSeconds(diff);
    };
    updateTimer();

    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [activeSession]);

  const speakInterviewerPrompt = useCallback(
    (text: string) => {
      speechRec.stopListening();
      speechSynth.speak(text);
    },
    [speechRec, speechSynth]
  );

  const handleStartInterview = useCallback(async () => {
    if (startGuardRef.current) return;
    startGuardRef.current = true;
    clearAutoAdvance();
    speechRec.stopListening();
    speechSynth.cancel();

    setApiError(null);
    setCompletedSession(null);
    setLatestEvaluation(null);
    setAnswerText('');
    setIsStarting(true);

    try {
      const res = await startInterviewApi({
        category: selectedCategory,
        difficulty: selectedDifficulty,
        durationMinutes: selectedDuration,
      });

      setActiveSession(res.session);
      setElapsedSeconds(0);
      const introLine = `${res.greeting} ${res.topicIntroduction}`.trim();
      setInterviewerNote(introLine);

      const spokenOpening = `${introLine} Question 1: ${res.currentQuestion.questionText}`;
      speakInterviewerPrompt(spokenOpening);
      refreshData().catch(() => {});
    } catch (error) {
      setApiError(extractApiError(error));
    } finally {
      setIsStarting(false);
      startGuardRef.current = false;
    }
  }, [
    clearAutoAdvance,
    refreshData,
    selectedCategory,
    selectedDifficulty,
    selectedDuration,
    setActiveSession,
    speakInterviewerPrompt,
    speechRec,
    speechSynth,
  ]);

  // Auto-start when launched from Dashboard "Start Interview" CTA
  useEffect(() => {
    if (autoStartRequested) {
      setAutoStartRequested(false);
      if (!activeSession || activeSession.status === 'completed') {
        handleStartInterview();
      }
    }
  }, [activeSession, autoStartRequested, handleStartInterview, setAutoStartRequested]);

  const handleToggleMic = () => {
    if (speechRec.isListening) {
      speechRec.stopListening();
    } else {
      speechSynth.cancel();
      speechRec.startListening();
    }
  };

  const handleRepeatQuestion = () => {
    if (!currentQuestion) return;
    speakInterviewerPrompt(
      `Question ${currentQuestion.questionNumber}: ${currentQuestion.questionText}`
    );
  };

  const handleNextQuestion = useCallback(
    async (options?: { skip?: boolean; useFollowUp?: boolean }) => {
      if (!activeSession) return;
      clearAutoAdvance();
      speechRec.stopListening();
      speechSynth.cancel();

      setApiError(null);
      setIsAdvancing(true);

      try {
        const res = await nextQuestionApi({
          sessionId: activeSession.sessionId,
          skip: options?.skip,
          useFollowUp: options?.useFollowUp,
        });

        setActiveSession(res.session);
        setLatestEvaluation(null);
        setAnswerText('');
        setInterviewerNote(res.transitionNote || '');

        const spoken = `${res.transitionNote ? `${res.transitionNote} ` : ''}Question ${res.currentQuestion.questionNumber}: ${res.currentQuestion.questionText}`;
        speakInterviewerPrompt(spoken);
      } catch (error) {
        setApiError(extractApiError(error));
      } finally {
        setIsAdvancing(false);
      }
    },
    [
      activeSession,
      clearAutoAdvance,
      setActiveSession,
      speakInterviewerPrompt,
      speechRec,
      speechSynth,
    ]
  );

  const handleSubmitAnswer = async () => {
    if (!activeSession || !currentQuestion) return;

    const fullAnswer = [answerText.trim(), speechRec.interimTranscript.trim()]
      .filter(Boolean)
      .join(' ')
      .trim();

    if (fullAnswer.length < 2) {
      setApiError('Please speak or type your answer before submitting.');
      return;
    }

    clearAutoAdvance();
    speechRec.stopListening();
    speechSynth.cancel();
    setAnswerText(fullAnswer);
    setApiError(null);
    setIsEvaluating(true);

    try {
      const res = await evaluateAnswerApi({
        sessionId: activeSession.sessionId,
        answer: fullAnswer,
        questionNumber: currentQuestion.questionNumber,
      });

      setActiveSession(res.session);
      setLatestEvaluation(res.evaluation);
      setInterviewerNote(res.evaluation.spokenSummary || '');

      const spokenFeedback = res.evaluation.spokenSummary
        ? `${res.evaluation.spokenSummary} Your score on this question is ${res.evaluation.overallScore} out of 10.`
        : `You scored ${res.evaluation.overallScore} out of 10 on this question.`;

      speechSynth.speak(spokenFeedback, () => {
        if (autoAdvanceEnabled) {
          autoAdvanceTimerRef.current = setTimeout(() => {
            handleNextQuestion();
          }, 4500);
        }
      });

      refreshData().catch(() => {});
    } catch (error) {
      setApiError(extractApiError(error));
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleEndInterview = async () => {
    if (!activeSession) return;
    clearAutoAdvance();
    speechRec.stopListening();
    speechSynth.cancel();
    setApiError(null);
    setIsEnding(true);

    try {
      const res = await endInterviewApi({
        sessionId: activeSession.sessionId,
        elapsedSeconds,
      });
      setCompletedSession(res.session);
      setActiveSession(null);
      setLatestEvaluation(null);
      setAnswerText('');
      await refreshData();
    } catch (error) {
      setApiError(extractApiError(error));
    } finally {
      setIsEnding(false);
    }
  };

  // Compute Orb visual state
  const orbState: OrbState = useMemo(() => {
    if (isStarting || isEvaluating || isAdvancing || isEnding) return 'processing';
    if (speechSynth.isSpeaking) return 'speaking';
    if (speechRec.isListening) return 'listening';
    return 'waiting';
  }, [
    isStarting,
    isEvaluating,
    isAdvancing,
    isEnding,
    speechSynth.isSpeaking,
    speechRec.isListening,
  ]);

  const orbCaption = useMemo(() => {
    if (isStarting) return 'Preparing your interview room...';
    if (isEvaluating) return 'Evaluating your response...';
    if (isAdvancing) return 'Formulating next question...';
    if (isEnding) return 'Finalizing session report...';
    if (speechSynth.isSpeaking) return 'AI Interviewer Speaking';
    if (speechRec.isListening) return 'Listening via Microphone';
    if (latestEvaluation) return 'Review Feedback or Continue';
    return 'Waiting for Your Answer';
  }, [
    isStarting,
    isEvaluating,
    isAdvancing,
    isEnding,
    speechSynth.isSpeaking,
    speechRec.isListening,
    latestEvaluation,
  ]);

  const plannedSeconds = (activeSession?.plannedDurationMinutes ?? selectedDuration) * 60;
  const remainingSeconds = Math.max(0, plannedSeconds - elapsedSeconds);
  const progressPercent = Math.min(100, Math.round((elapsedSeconds / plannedSeconds) * 100));
  const answeredCount =
    activeSession?.questions.filter((q) => q.evaluation !== null).length ?? 0;

  // Completed session summary screen
  if (completedSession) {
    const scoreTone = getScoreTone(completedSession.overallScore);
    const evaluatedQuestions = completedSession.questions.filter((q) => q.evaluation !== null);

    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div>
              <p className="text-xs text-slate-400">
                <span>Session Complete</span>
                <span className="mx-2 text-slate-600">·</span>
                <span>{completedSession.category}</span>
                <span className="mx-2 text-slate-600">·</span>
                <span>{completedSession.difficulty}</span>
              </p>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-white">
                Interview Performance Summary
              </h1>
            </div>

            <div className="text-right">
              <p className="text-xs text-slate-400">Overall Score</p>
              <p className={`mt-1 font-mono text-3xl font-semibold tabular-nums ${scoreTone.textClass}`}>
                {completedSession.overallScore.toFixed(1)}
                <span className="text-base text-slate-500 font-normal">/10</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-slate-800/80 pb-6">
            <div>
              <p className="text-xs text-slate-400">Technical Accuracy</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                {completedSession.averageBreakdown.technicalAccuracy.toFixed(1)}/10
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Conceptual Depth</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                {completedSession.averageBreakdown.conceptualUnderstanding.toFixed(1)}/10
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Communication</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                {completedSession.averageBreakdown.communication.toFixed(1)}/10
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Duration · Answered</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                {formatDuration(completedSession.actualDurationSeconds)} · {evaluatedQuestions.length}Q
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setCompletedSession(null);
                handleStartInterview();
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:from-indigo-500 hover:to-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Practice Again</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCompletedSession(null);
                setView('history');
              }}
              className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              View History
            </button>
            <button
              type="button"
              onClick={() => {
                setCompletedSession(null);
                setView('analytics');
              }}
              className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Analytics
            </button>
          </div>
        </div>

        {/* Question-by-Question Review */}
        {completedSession.questions.length > 0 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              Session Transcript & Feedback
            </h2>
            {completedSession.questions.map((q) => (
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
                  <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5 text-sm text-slate-400">
                    <p className="font-medium text-slate-200">
                      Q{q.questionNumber}. {q.questionText}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      {q.skipped ? 'Question skipped' : 'Not answered before ending session'}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    );
  }

  // Pre-start Room View (when user visits Interview Room directly without an active session)
  if (!activeSession) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-6 sm:p-10 space-y-8">
          <div className="flex flex-col items-center text-center space-y-4">
            <VoiceOrb state={isStarting ? 'processing' : 'waiting'} caption={orbCaption} />
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white [text-wrap:balance]">
              AI Voice Interview Room
            </h1>
            <p className="max-w-xl text-sm text-slate-400 leading-relaxed">
              Your AI technical interviewer will greet you, introduce the topic, speak one dynamic question at a time, listen to your response, and evaluate every answer in detail.
            </p>
          </div>

          {apiError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200"
            >
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium text-rose-100">Unable to start interview</p>
                <p className="text-rose-200/90">{apiError}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-slate-800/80 py-6">
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-slate-400">Category</span>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {INTERVIEW_CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-slate-400">Difficulty</span>
              <select
                value={selectedDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value as typeof selectedDifficulty)}
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-slate-400">Duration</span>
              <select
                value={selectedDuration}
                onChange={(e) => setSelectedDuration(Number(e.target.value) as typeof selectedDuration)}
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {DURATIONS.map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span>
                Speech Input:{' '}
                <strong className="text-slate-200">
                  {speechRec.isSupported ? 'Available' : 'Text Mode Fallback'}
                </strong>
              </span>
              <span className="text-slate-600">·</span>
              <button
                type="button"
                onClick={speechSynth.toggleVoice}
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                {speechSynth.voiceEnabled ? (
                  <>
                    <Volume2 className="h-4 w-4 text-indigo-400" />
                    <span>Voice On</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-4 w-4 text-slate-500" />
                    <span>Voice Off</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={handleStartInterview}
              disabled={isStarting}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition-all hover:from-indigo-500 hover:to-blue-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isStarting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Starting Interview...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start Interview</span>
                </>
              )}
            </button>
          </div>
        </div>
      </main>
    );
  }

  const busy = isEvaluating || isAdvancing || isEnding || isStarting;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Compact Session Progress Header */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0B1120] p-4 sm:px-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-2 text-slate-300">
            <span className="font-display font-semibold text-white">
              {activeSession.category}
            </span>
            <span className="text-slate-600">·</span>
            <span>{activeSession.difficulty}</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-indigo-300">
              Question {currentQuestion?.questionNumber ?? 1}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-slate-400">
              Answered: {answeredCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="text-slate-400">
              AI Status:{' '}
              <strong className="text-slate-200 font-medium capitalize">{orbState}</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-400">
              Mic:{' '}
              <strong className="text-slate-200 font-medium">
                {!speechRec.isSupported
                  ? 'Text Mode'
                  : speechRec.isListening
                    ? 'Listening'
                    : 'Off'}
              </strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-slate-200">
              {formatDuration(remainingSeconds)} left
            </span>
          </div>
        </div>

        {/* Clean hairline progress bar */}
        <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            style={{ width: `${progressPercent}%` }}
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-500 transition-all duration-500"
          />
        </div>
      </section>

      {/* Main Two-Column Interview Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Voice Assistant Orb + Controls */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-800/90 bg-[#0B1120] p-6 space-y-6">
          <div className="py-4">
            <VoiceOrb
              state={orbState}
              audioLevel={speechRec.audioLevel}
              caption={orbCaption}
            />
          </div>

          {interviewerNote && (
            <div className="border-t border-slate-800/80 pt-4 text-center">
              <p className="text-sm text-slate-300 leading-relaxed">
                “{interviewerNote}”
              </p>
            </div>
          )}

          {/* Voice & Session Control Deck */}
          <div className="space-y-3 border-t border-slate-800/80 pt-5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleToggleMic}
                disabled={busy || Boolean(latestEvaluation) || !speechRec.isSupported}
                className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-all disabled:opacity-45 whitespace-nowrap cursor-pointer ${
                  speechRec.isListening
                    ? 'bg-sky-600 text-white hover:bg-sky-500'
                    : 'border border-slate-700 bg-[#0F172A] text-slate-200 hover:border-indigo-500/60 hover:text-white'
                }`}
              >
                {speechRec.isListening ? (
                  <>
                    <Mic className="h-4 w-4" />
                    <span>Mic On</span>
                  </>
                ) : (
                  <>
                    <MicOff className="h-4 w-4" />
                    <span>Mic Off</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={speechRec.stopListening}
                disabled={!speechRec.isListening}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop Listening</span>
              </button>

              <button
                type="button"
                onClick={handleRepeatQuestion}
                disabled={busy || !currentQuestion}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Repeat Question</span>
              </button>

              <button
                type="button"
                onClick={speechSynth.toggleVoice}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap cursor-pointer"
              >
                {speechSynth.voiceEnabled ? (
                  <>
                    <Volume2 className="h-4 w-4 text-indigo-400" />
                    <span>Voice On</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-4 w-4 text-slate-500" />
                    <span>Voice Off</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800/80 pt-3.5 text-xs text-slate-400">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoAdvanceEnabled}
                  onChange={(e) => {
                    setAutoAdvanceEnabled(e.target.checked);
                    if (!e.target.checked) clearAutoAdvance();
                  }}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-indigo-500"
                />
                <span>Auto-advance to next question after voice feedback</span>
              </label>
            </div>
          </div>

          {/* Microphone Error / Fallback Notice */}
          {speechRec.micError && (
            <div
              role="alert"
              className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-3.5 text-xs text-amber-200 leading-relaxed"
            >
              {speechRec.micError}
            </div>
          )}

          {!speechRec.isSupported && (
            <div className="rounded-xl border border-slate-800 bg-[#070B14] p-3.5 text-xs text-slate-400 leading-relaxed">
              Browser Speech Recognition is unavailable here. Text mode is fully active — type or edit your answer on the right and submit normally.
            </div>
          )}
        </section>

        {/* Right Zone: Current Question + Transcribed Answer + AI Evaluation */}
        <div className="lg:col-span-7 space-y-6">
          {apiError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200"
            >
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
              <div className="flex-1">
                <p className="font-medium text-rose-100">Request could not be completed</p>
                <p className="mt-0.5 text-rose-200/90">{apiError}</p>
              </div>
              <button
                type="button"
                onClick={() => setApiError(null)}
                className="text-xs text-rose-300 hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Active Question Panel */}
          {currentQuestion && (
            <section className="rounded-2xl border border-slate-800/90 bg-[#0B1120] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div>
                  <span className="font-mono font-medium text-indigo-300">
                    Question {currentQuestion.questionNumber}
                  </span>
                  <span className="mx-2 text-slate-600">·</span>
                  <span>{currentQuestion.topicTag}</span>
                  <span className="mx-2 text-slate-600">·</span>
                  <span>{currentQuestion.adaptiveLevel}</span>
                </div>
                {activeSession.overallScore > 0 && (
                  <span className="font-mono tabular-nums text-slate-300">
                    Session Avg: {activeSession.overallScore.toFixed(1)}/10
                  </span>
                )}
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-medium text-white leading-snug">
                {currentQuestion.questionText}
              </h2>
            </section>
          )}

          {/* Transcribed / Typed Answer Input Panel */}
          <section className="rounded-2xl border border-slate-800/90 bg-[#0B1120] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="candidate-answer-input"
                className="text-sm font-medium text-slate-200"
              >
                Your Answer (Voice Transcript or Text)
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {answerText.trim().length} chars
              </span>
            </div>

            <textarea
              id="candidate-answer-input"
              rows={5}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              disabled={busy || Boolean(latestEvaluation)}
              placeholder={
                speechRec.isSupported
                  ? 'Click "Mic Off" to start speaking, or type and edit your answer directly here...'
                  : 'Type your interview response here...'
              }
              className="w-full resize-y rounded-xl border border-slate-800 bg-[#070B14] p-4 text-sm text-slate-100 placeholder:text-slate-500 leading-relaxed focus:border-indigo-500 focus:outline-none disabled:opacity-65"
            />

            {speechRec.interimTranscript && (
              <p className="text-xs text-sky-300/90 italic">
                Hearing: “{speechRec.interimTranscript}”
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleNextQuestion({ skip: true })}
                  disabled={busy || Boolean(latestEvaluation)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-white disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SkipForward className="h-4 w-4" />
                  <span>Skip Question</span>
                </button>

                <button
                  type="button"
                  onClick={handleEndInterview}
                  disabled={busy}
                  className="rounded-lg border border-rose-500/35 px-3.5 py-2 text-sm font-medium text-rose-300 transition-colors hover:bg-rose-950/40 hover:text-rose-200 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isEnding ? 'Ending...' : 'End Interview'}
                </button>
              </div>

              <button
                type="button"
                onClick={handleSubmitAnswer}
                disabled={
                  busy ||
                  Boolean(latestEvaluation) ||
                  (answerText.trim().length < 2 && speechRec.interimTranscript.trim().length < 2)
                }
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-500 hover:to-blue-500 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isEvaluating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Evaluating...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Submit Answer</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* AI Evaluation Feedback Panel */}
          {latestEvaluation && currentQuestion && (
            <FeedbackPanel
              questionText={currentQuestion.questionText}
              candidateAnswer={currentQuestion.candidateAnswer || answerText}
              evaluation={latestEvaluation}
              onNextQuestion={() => handleNextQuestion()}
              onAskFollowUp={() => handleNextQuestion({ useFollowUp: true })}
              onEndInterview={handleEndInterview}
              loadingNext={isAdvancing}
            />
          )}
        </div>
      </div>
    </main>
  );
}
