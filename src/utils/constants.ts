export interface CategoryOption {
  name: string;
  focus: string;
}

export const INTERVIEW_CATEGORIES: CategoryOption[] = [
  { name: 'Machine Learning', focus: 'Models, generalization, bias-variance, metrics' },
  { name: 'Deep Learning', focus: 'Neural architectures, backprop, transformers' },
  { name: 'Artificial Intelligence', focus: 'Search, reasoning, agents, LLM systems' },
  { name: 'Python', focus: 'Internals, concurrency, generators, typing' },
  { name: 'Java', focus: 'JVM memory, multithreading, streams, OOP' },
  { name: 'Data Structures and Algorithms', focus: 'Complexity, trees, graphs, dynamic programming' },
  { name: 'DBMS', focus: 'Indexing, ACID transactions, normalization, SQL' },
  { name: 'Operating Systems', focus: 'Scheduling, virtual memory, locks, deadlocks' },
  { name: 'Computer Networks', focus: 'TCP/IP, HTTP, DNS, TLS, load balancing' },
  { name: 'Full Stack Development', focus: 'API architecture, auth, caching, web security' },
  { name: 'MERN Stack', focus: 'MongoDB, Express, React state, Node event loop' },
  { name: 'HR Interview', focus: 'Leadership, conflict resolution, behavioral STAR' },
  { name: 'Project-Based Interview', focus: 'Architecture decisions, trade-offs, scale' },
  { name: 'Mixed Technical Interview', focus: 'Cross-domain engineering and systems thinking' },
];

export const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'] as const;
export type DifficultyLevel = (typeof DIFFICULTIES)[number];

export const DURATIONS = [10, 20, 30] as const;
export type DurationMinutes = (typeof DURATIONS)[number];

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getScoreTone(score: number): {
  label: string;
  textClass: string;
  barClass: string;
} {
  if (score >= 8) {
    return {
      label: 'Strong',
      textClass: 'text-emerald-400',
      barClass: 'bg-emerald-500',
    };
  }
  if (score >= 6) {
    return {
      label: 'Solid',
      textClass: 'text-sky-400',
      barClass: 'bg-sky-500',
    };
  }
  if (score >= 4) {
    return {
      label: 'Needs Depth',
      textClass: 'text-amber-400',
      barClass: 'bg-amber-500',
    };
  }
  return {
    label: 'Gap Identified',
    textClass: 'text-rose-400',
    barClass: 'bg-rose-500',
  };
}
