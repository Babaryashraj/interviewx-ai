export type OrbState = 'speaking' | 'listening' | 'processing' | 'waiting';

interface VoiceOrbProps {
  state: OrbState;
  audioLevel?: number;
  size?: 'md' | 'lg';
  caption?: string;
}

const STATE_LABELS: Record<OrbState, string> = {
  speaking: 'AI Interviewer Speaking',
  listening: 'Listening to Your Answer',
  processing: 'Evaluating & Thinking',
  waiting: 'Ready for Your Response',
};

export default function VoiceOrb({
  state,
  audioLevel = 0,
  size = 'lg',
  caption,
}: VoiceOrbProps) {
  const isLarge = size === 'lg';
  const containerClass = isLarge ? 'h-52 w-52 sm:h-56 sm:w-56' : 'h-40 w-40';
  const coreClass = isLarge ? 'h-36 w-36 sm:h-40 sm:w-40' : 'h-28 w-28';

  const dynamicScale =
    state === 'listening' ? 1 + Math.min(0.18, audioLevel * 0.25) : 1;

  return (
    <div className="flex flex-col items-center justify-center select-none">
      <div
        className={`relative flex items-center justify-center ${containerClass}`}
        role="img"
        aria-label={caption || STATE_LABELS[state]}
      >
        {/* Ambient radial backdrop */}
        <div
          aria-hidden="true"
          className={`absolute inset-2 rounded-full blur-2xl transition-opacity duration-500 ${
            state === 'speaking'
              ? 'bg-gradient-to-tr from-violet-600/45 via-indigo-500/40 to-blue-500/45 opacity-100'
              : state === 'listening'
                ? 'bg-gradient-to-tr from-blue-600/45 via-cyan-500/35 to-indigo-500/45 opacity-100'
                : state === 'processing'
                  ? 'bg-gradient-to-tr from-purple-600/40 via-indigo-600/35 to-sky-500/40 opacity-90'
                  : 'bg-gradient-to-tr from-indigo-700/25 via-blue-700/20 to-violet-700/25 opacity-70'
          }`}
        />

        {/* Speaking sound waves */}
        {state === 'speaking' && (
          <>
            <span
              aria-hidden="true"
              className="animate-orb-ring absolute inset-3 rounded-full border border-indigo-400/50"
            />
            <span
              aria-hidden="true"
              className="animate-orb-ring-delayed absolute inset-3 rounded-full border border-blue-400/40"
            />
          </>
        )}

        {/* Listening reactive acoustic halo */}
        {state === 'listening' && (
          <span
            aria-hidden="true"
            style={{ transform: `scale(${dynamicScale})` }}
            className="animate-orb-listen absolute inset-4 rounded-full border-2 border-sky-400/55 transition-transform duration-75"
          />
        )}

        {/* Processing orbital arcs */}
        {state === 'processing' && (
          <>
            <span
              aria-hidden="true"
              className="animate-orb-orbit absolute inset-3 rounded-full border-2 border-transparent border-t-indigo-400 border-r-violet-400/70"
            />
            <span
              aria-hidden="true"
              className="animate-orb-orbit-reverse absolute inset-6 rounded-full border border-transparent border-b-blue-400 border-l-indigo-300/60"
            />
          </>
        )}

        {/* Main luminous voice sphere */}
        <div
          style={
            state === 'listening'
              ? { transform: `scale(${1 + Math.min(0.12, audioLevel * 0.16)})` }
              : undefined
          }
          className={`relative flex items-center justify-center rounded-full shadow-[0_0_50px_rgba(79,70,229,0.35)] transition-transform duration-150 ${coreClass} ${
            state === 'speaking'
              ? 'animate-orb-speak bg-[radial-gradient(circle_at_30%_30%,#a78bfa_0%,#6366f1_42%,#1d4ed8_78%,#0f172a_100%)]'
              : state === 'listening'
                ? 'bg-[radial-gradient(circle_at_30%_28%,#7dd3fc_0%,#3b82f6_42%,#4f46e5_78%,#0f172a_100%)]'
                : state === 'processing'
                  ? 'animate-orb-breathe bg-[radial-gradient(circle_at_35%_30%,#c084fc_0%,#6366f1_48%,#1e3a8a_82%,#0b1120_100%)]'
                  : 'animate-orb-breathe bg-[radial-gradient(circle_at_32%_28%,#818cf8_0%,#4338ca_46%,#1e293b_86%,#090d18_100%)]'
          }`}
        >
          {/* Specular inner sheen */}
          <div
            aria-hidden="true"
            className="absolute inset-2 rounded-full bg-[radial-gradient(circle_at_28%_22%,rgba(255,255,255,0.42)_0%,rgba(255,255,255,0.06)_38%,transparent_72%)]"
          />

          {/* Subtle center waveform bars inside orb */}
          <div aria-hidden="true" className="relative z-10 flex items-center gap-1.5 h-8">
            {[0, 1, 2, 3, 4].map((bar) => {
              let heightPx = 8;
              if (state === 'speaking') {
                const pattern = [14, 26, 32, 22, 16];
                heightPx = pattern[bar];
              } else if (state === 'listening') {
                const base = [10, 16, 22, 16, 10][bar];
                heightPx = Math.round(base + audioLevel * 18 * (bar === 2 ? 1.2 : 0.85));
              } else if (state === 'processing') {
                heightPx = [10, 14, 18, 14, 10][bar];
              } else {
                heightPx = [6, 10, 14, 10, 6][bar];
              }

              return (
                <span
                  key={bar}
                  style={{ height: `${Math.min(34, heightPx)}px` }}
                  className="w-1 rounded-full bg-white/85 transition-[height] duration-150"
                />
              );
            })}
          </div>
        </div>
      </div>

      <p className="mt-3 text-sm font-medium text-slate-300 tracking-wide">
        {caption || STATE_LABELS[state]}
      </p>
    </div>
  );
}
