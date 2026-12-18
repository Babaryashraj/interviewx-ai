import { Play } from 'lucide-react';
import { useInterviewContext } from '../context/InterviewContext.tsx';
import { formatShortDate, getScoreTone } from '../utils/constants.ts';

export default function AnalyticsPage() {
  const { analytics, loadingData, launchInterviewFromDashboard } = useInterviewContext();

  const trend = analytics?.improvementOverTime ?? [];
  const topics = analytics?.topicPerformance ?? [];
  const strongAreas = analytics?.strongAreas ?? [];
  const weakAreas = analytics?.weakAreas ?? [];

  // SVG line chart dimensions
  const chartW = 720;
  const chartH = 220;
  const padX = 42;
  const padY = 24;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padY * 2;

  const chartPoints = trend.map((point, idx) => {
    const x =
      trend.length === 1
        ? padX + plotW / 2
        : padX + (idx / (trend.length - 1)) * plotW;
    const y = padY + plotH - (Math.min(10, Math.max(0, point.score)) / 10) * plotH;
    return { ...point, x, y };
  });

  const polylinePath = chartPoints.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div className="border-b border-slate-800/80 pb-6">
        <h1 className="font-display text-3xl font-semibold text-white">
          Performance Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Track score progression across interviews, identify strong technical pillars, and target weak areas.
        </p>
      </div>

      {/* Top 4 KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80 rounded-xl border border-slate-800/80 bg-[#0B1120]">
        <div className="p-6">
          <p className="text-xs font-medium text-slate-400">Average Score</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-white">
            {loadingData ? '—' : `${(analytics?.averageScore ?? 0).toFixed(1)} / 10`}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-slate-400">Completed Interviews</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-white">
            {loadingData ? '—' : analytics?.totalInterviewsCompleted ?? 0}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-slate-400">Questions Evaluated</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-white">
            {loadingData ? '—' : analytics?.questionsAnswered ?? 0}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-slate-400">Current Level</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-indigo-300">
            {loadingData ? '—' : analytics?.performanceLevel ?? 'Ready to Start'}
          </p>
        </div>
      </section>

      {!loadingData && topics.length === 0 ? (
        <section className="rounded-2xl border border-slate-800/90 bg-[#0B1120] px-6 py-16 text-center space-y-4">
          <h2 className="font-display text-xl font-semibold text-white">
            Your analytics will populate after your first evaluated answer
          </h2>
          <p className="mx-auto max-w-md text-sm text-slate-400">
            Start a voice or text interview to unlock topic-wise score comparisons, strong/weak area detection, and longitudinal improvement charts.
          </p>
          <button
            type="button"
            onClick={launchInterviewFromDashboard}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-indigo-500 hover:to-blue-500 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Start Interview</span>
          </button>
        </section>
      ) : (
        <>
          {/* Improvement Over Time Line Chart */}
          <section className="rounded-2xl border border-slate-800/90 bg-[#0B1120] p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Improvement Over Time
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Overall interview score trend across chronological sessions (0–10 scale)
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-400">
                {trend.length} {trend.length === 1 ? 'session' : 'sessions'}
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full min-w-[480px] h-auto"
                role="img"
                aria-label="Interview score progression over time"
              >
                {/* Horizontal grid lines at 0, 2.5, 5, 7.5, 10 */}
                {[0, 2.5, 5, 7.5, 10].map((tick) => {
                  const y = padY + plotH - (tick / 10) * plotH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={chartW - padX}
                        y2={y}
                        stroke="#1E293B"
                        strokeWidth="1"
                      />
                      <text
                        x={padX - 10}
                        y={y + 4}
                        textAnchor="end"
                        fill="#64748B"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {/* Trend line */}
                {chartPoints.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="url(#scoreLineGradient)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polylinePath}
                  />
                )}

                <defs>
                  <linearGradient id="scoreLineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#818CF8" />
                    <stop offset="100%" stopColor="#38BDF8" />
                  </linearGradient>
                </defs>

                {/* Data nodes */}
                {chartPoints.map((pt) => (
                  <g key={pt.sessionId}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="5"
                      fill="#070B14"
                      stroke="#6366F1"
                      strokeWidth="2.5"
                    >
                      <title>{`${pt.category} (${pt.difficulty}) — ${pt.score.toFixed(1)}/10 on ${formatShortDate(pt.date)}`}</title>
                    </circle>
                    <text
                      x={pt.x}
                      y={pt.y - 11}
                      textAnchor="middle"
                      fill="#E2E8F0"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {pt.score.toFixed(1)}
                    </text>
                    <text
                      x={pt.x}
                      y={chartH - 4}
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      #{pt.index}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </section>

          {/* Topic-Wise Performance + Strong / Weak Areas */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Topic-wise breakdown */}
            <section className="lg:col-span-7 rounded-2xl border border-slate-800/90 bg-[#0B1120] p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Topic-Wise Performance
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Average rubric score by interview category
                </p>
              </div>

              <div className="space-y-4">
                {topics.map((topic) => {
                  const tone = getScoreTone(topic.averageScore);
                  return (
                    <div key={topic.category} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-medium text-slate-200 truncate">
                          {topic.category}
                        </span>
                        <span className="text-xs text-slate-400 shrink-0 font-mono tabular-nums">
                          {topic.questionsAnswered}Q ·{' '}
                          <strong className={tone.textClass}>
                            {topic.averageScore.toFixed(1)}/10
                          </strong>
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          style={{ width: `${Math.min(100, topic.averageScore * 10)}%` }}
                          className={`h-full rounded-full ${tone.barClass}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Strong & Weak Areas */}
            <section className="lg:col-span-5 rounded-2xl border border-slate-800/90 bg-[#0B1120] p-6 space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-emerald-400">
                  Strong Areas
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Topics averaging 7.0/10 or higher
                </p>
                {strongAreas.length > 0 ? (
                  <ul className="mt-4 divide-y divide-slate-800/70">
                    {strongAreas.map((area) => (
                      <li
                        key={area.category}
                        className="flex items-center justify-between py-2.5 text-sm"
                      >
                        <span className="text-slate-200">{area.category}</span>
                        <span className="font-mono tabular-nums text-emerald-400">
                          {area.averageScore.toFixed(1)}/10
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    Keep practicing to build tracks above 7.0/10.
                  </p>
                )}
              </div>

              <div className="border-t border-slate-800/80 pt-6">
                <h2 className="font-display text-lg font-semibold text-amber-400">
                  Weak Areas to Focus On
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Topics currently averaging below 7.0/10
                </p>
                {weakAreas.length > 0 ? (
                  <ul className="mt-4 divide-y divide-slate-800/70">
                    {weakAreas.map((area) => (
                      <li
                        key={area.category}
                        className="flex items-center justify-between py-2.5 text-sm"
                      >
                        <span className="text-slate-200">{area.category}</span>
                        <span className="font-mono tabular-nums text-amber-400">
                          {area.averageScore.toFixed(1)}/10
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    No weak areas flagged yet across your practiced categories.
                  </p>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </main>
  );
}
