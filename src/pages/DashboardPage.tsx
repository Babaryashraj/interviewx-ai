import { ArrowRight, Play } from 'lucide-react';
import VoiceOrb from '../components/VoiceOrb.tsx';
import { useInterviewContext } from '../context/InterviewContext.tsx';
import {
  DIFFICULTIES,
  DURATIONS,
  INTERVIEW_CATEGORIES,
} from '../utils/constants.ts';

export default function DashboardPage() {
  const {
    selectedCategory,
    setSelectedCategory,
    selectedDifficulty,
    setSelectedDifficulty,
    selectedDuration,
    setSelectedDuration,
    analytics,
    loadingData,
    launchInterviewFromDashboard,
    setView,
  } = useInterviewContext();

  const totalCompleted = analytics?.totalInterviewsCompleted ?? 0;
  const averageScore = analytics?.averageScore ?? 0;
  const questionsAnswered = analytics?.questionsAnswered ?? 0;
  const performanceLevel = analytics?.performanceLevel ?? 'Ready to Start';

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-12">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
              Welcome back! Ready for your interview?
            </h1>
            <p className="max-w-2xl text-base text-slate-400 leading-relaxed">
              Practice realistic technical and behavioral interviews with an adaptive AI voice coach. Speak naturally or type your responses to get honest scoring, missing-concept breakdowns, and interview-ready model answers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={launchInterviewFromDashboard}
              className="inline-flex items-center gap-2.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition-all duration-150 hover:from-indigo-500 hover:to-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Start Interview</span>
            </button>

            <button
              type="button"
              onClick={() => setView('history')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0D1424] px-5 py-3 text-sm font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Review Past Sessions</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <p className="text-xs text-slate-400">
            Selected setup: <span className="text-slate-200 font-medium">{selectedCategory}</span>
            <span className="mx-2 text-slate-600">·</span>
            <span className="text-slate-200 font-medium">{selectedDifficulty}</span>
            <span className="mx-2 text-slate-600">·</span>
            <span className="text-slate-200 font-medium font-mono tabular-nums">{selectedDuration} min</span>
          </p>
        </div>

        <div className="lg:col-span-5 flex items-center justify-center">
          <div className="w-full rounded-2xl border border-slate-800/80 bg-[#0B1120] py-8 px-6 flex flex-col items-center justify-center">
            <VoiceOrb
              state="waiting"
              size="md"
              caption="Voice & Text Interview Coach Ready"
            />
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column KPI Strip */}
      <section
        aria-label="Performance Summary"
        className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80 rounded-xl border border-slate-800/80 bg-[#0B1120]"
      >
        <div className="p-6">
          <p className="text-xs font-medium text-slate-400">Interviews Completed</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-white">
            {loadingData ? '—' : totalCompleted}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-400">Average Interview Score</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-white">
            {loadingData
              ? '—'
              : questionsAnswered > 0
                ? `${averageScore.toFixed(1)} / 10`
                : '0.0 / 10'}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-400">Questions Answered</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-white">
            {loadingData ? '—' : questionsAnswered}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-400">Performance Level</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-indigo-300">
            {loadingData ? '—' : performanceLevel}
          </p>
        </div>
      </section>

      {/* Interview Configuration */}
      <section aria-label="Configure Interview Session" className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-800/80 pb-6">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Configure Your Session
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Choose an interview track, target difficulty, and session duration before entering the interview room.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            {/* Difficulty selector */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-400">Difficulty</span>
              <div
                role="group"
                aria-label="Interview Difficulty"
                className="inline-flex rounded-lg border border-slate-800 bg-[#0B1120] p-1"
              >
                {DIFFICULTIES.map((level) => {
                  const active = selectedDifficulty === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setSelectedDifficulty(level)}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Duration selector */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-400">Duration</span>
              <div
                role="group"
                aria-label="Interview Duration"
                className="inline-flex rounded-lg border border-slate-800 bg-[#0B1120] p-1"
              >
                {DURATIONS.map((mins) => {
                  const active = selectedDuration === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setSelectedDuration(mins)}
                      className={`rounded-md px-3.5 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {mins} min
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 14 Categories Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-slate-300">
              Interview Categories
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              14 Tracks Available
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {INTERVIEW_CATEGORIES.map((item) => {
              const active = selectedCategory === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setSelectedCategory(item.name)}
                  className={`group rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer ${
                    active
                      ? 'border-indigo-500/80 bg-indigo-950/35'
                      : 'border-slate-800/90 bg-[#0B1120] hover:border-slate-700 hover:bg-[#0F172A]'
                  }`}
                >
                  <p
                    className={`font-display text-sm font-semibold transition-colors ${
                      active ? 'text-white' : 'text-slate-200 group-hover:text-white'
                    }`}
                  >
                    {item.name}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                    {item.focus}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
