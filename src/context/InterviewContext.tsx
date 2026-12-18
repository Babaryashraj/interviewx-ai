import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  getAnalyticsApi,
  getInterviewHistoryApi,
  type AnalyticsData,
  type InterviewSession,
  type InterviewSummary,
} from '../services/api.ts';
import type { DifficultyLevel, DurationMinutes } from '../utils/constants.ts';

export type AppView = 'dashboard' | 'room' | 'history' | 'analytics';

interface InterviewContextValue {
  view: AppView;
  setView: (view: AppView) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  selectedDifficulty: DifficultyLevel;
  setSelectedDifficulty: (difficulty: DifficultyLevel) => void;
  selectedDuration: DurationMinutes;
  setSelectedDuration: (duration: DurationMinutes) => void;
  activeSession: InterviewSession | null;
  setActiveSession: (session: InterviewSession | null) => void;
  analytics: AnalyticsData | null;
  history: InterviewSummary[];
  loadingData: boolean;
  dataError: string | null;
  refreshData: () => Promise<void>;
  autoStartRequested: boolean;
  setAutoStartRequested: (val: boolean) => void;
  launchInterviewFromDashboard: () => void;
}

const InterviewContext = createContext<InterviewContextValue | null>(null);

export function InterviewProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<AppView>('dashboard');
  const [selectedCategory, setSelectedCategory] = useState<string>('Machine Learning');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyLevel>('Intermediate');
  const [selectedDuration, setSelectedDuration] = useState<DurationMinutes>(20);
  const [activeSession, setActiveSession] = useState<InterviewSession | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [history, setHistory] = useState<InterviewSummary[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [autoStartRequested, setAutoStartRequested] = useState(false);

  const refreshData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [analyticsRes, historyRes] = await Promise.all([
        getAnalyticsApi(),
        getInterviewHistoryApi(),
      ]);
      setAnalytics(analyticsRes);
      setHistory(historyRes.interviews);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load interview records.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const launchInterviewFromDashboard = useCallback(() => {
    setAutoStartRequested(true);
    setView('room');
  }, []);

  return (
    <InterviewContext.Provider
      value={{
        view,
        setView,
        selectedCategory,
        setSelectedCategory,
        selectedDifficulty,
        setSelectedDifficulty,
        selectedDuration,
        setSelectedDuration,
        activeSession,
        setActiveSession,
        analytics,
        history,
        loadingData,
        dataError,
        refreshData,
        autoStartRequested,
        setAutoStartRequested,
        launchInterviewFromDashboard,
      }}
    >
      {children}
    </InterviewContext.Provider>
  );
}

export function useInterviewContext(): InterviewContextValue {
  const ctx = useContext(InterviewContext);
  if (!ctx) {
    throw new Error('useInterviewContext must be used inside InterviewProvider');
  }
  return ctx;
}
