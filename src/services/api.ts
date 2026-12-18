import axios from 'axios';
import type { DifficultyLevel, DurationMinutes } from '../utils/constants.ts';

export interface ScoreBreakdown {
  technicalAccuracy: number;
  conceptualUnderstanding: number;
  communication: number;
  completeness: number;
}

export interface EvaluationFeedback {
  overallScore: number;
  scores: ScoreBreakdown;
  correct: string[];
  incorrect: string[];
  missing: string[];
  howToImprove: string[];
  idealAnswer: string;
  followUpQuestion: string;
  spokenSummary: string;
}

export interface InterviewQuestion {
  questionNumber: number;
  questionText: string;
  topicTag: string;
  adaptiveLevel: string;
  candidateAnswer: string;
  skipped: boolean;
  evaluation: EvaluationFeedback | null;
  askedAt: string;
  answeredAt: string | null;
}

export interface InterviewSession {
  sessionId: string;
  category: string;
  difficulty: DifficultyLevel;
  plannedDurationMinutes: DurationMinutes;
  actualDurationSeconds: number;
  status: 'in_progress' | 'completed';
  greeting: string;
  topicIntroduction: string;
  questions: InterviewQuestion[];
  overallScore: number;
  averageBreakdown: ScoreBreakdown;
  startedAt: string;
  endedAt: string | null;
}

export interface InterviewSummary {
  sessionId: string;
  category: string;
  difficulty: DifficultyLevel;
  plannedDurationMinutes: DurationMinutes;
  actualDurationSeconds: number;
  status: 'in_progress' | 'completed';
  overallScore: number;
  averageBreakdown: ScoreBreakdown;
  totalQuestions: number;
  answeredQuestions: number;
  startedAt: string;
  endedAt: string | null;
}

export interface TopicMetric {
  category: string;
  averageScore: number;
  interviews: number;
  questionsAnswered: number;
}

export interface ProgressPoint {
  index: number;
  sessionId: string;
  date: string;
  category: string;
  difficulty: DifficultyLevel;
  score: number;
}

export interface AnalyticsData {
  totalInterviewsCompleted: number;
  totalSessionsRecorded: number;
  averageScore: number;
  questionsAnswered: number;
  performanceLevel: string;
  topicPerformance: TopicMetric[];
  strongAreas: TopicMetric[];
  weakAreas: TopicMetric[];
  improvementOverTime: ProgressPoint[];
}

const apiClient = axios.create({
  baseURL: '/api',
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const serverMessage = (error.response?.data as { error?: string } | undefined)?.error;
    if (serverMessage) return serverMessage;
    if (error.code === 'ECONNABORTED') {
      return 'The request timed out while waiting for the AI interviewer. Please try again.';
    }
    return error.message || 'Network error while reaching the interview server.';
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unexpected error occurred.';
}

export async function startInterviewApi(payload: {
  category: string;
  difficulty: DifficultyLevel;
  durationMinutes: DurationMinutes;
}): Promise<{
  session: InterviewSession;
  currentQuestion: InterviewQuestion;
  greeting: string;
  topicIntroduction: string;
  model: string;
}> {
  const { data } = await apiClient.post('/interview/start', payload);
  return data;
}

export async function generateQuestionApi(payload: {
  sessionId: string;
  focusPrompt?: string;
}): Promise<{
  session: InterviewSession;
  currentQuestion: InterviewQuestion;
  transitionNote: string;
}> {
  const { data } = await apiClient.post('/interview/question', payload);
  return data;
}

export async function evaluateAnswerApi(payload: {
  sessionId: string;
  answer: string;
  questionNumber?: number;
}): Promise<{
  session: InterviewSession;
  question: InterviewQuestion;
  evaluation: EvaluationFeedback;
}> {
  const { data } = await apiClient.post('/interview/evaluate', payload);
  return data;
}

export async function nextQuestionApi(payload: {
  sessionId: string;
  skip?: boolean;
  useFollowUp?: boolean;
}): Promise<{
  session: InterviewSession;
  currentQuestion: InterviewQuestion;
  transitionNote: string;
}> {
  const { data } = await apiClient.post('/interview/next', payload);
  return data;
}

export async function endInterviewApi(payload: {
  sessionId: string;
  elapsedSeconds?: number;
}): Promise<{ session: InterviewSession }> {
  const { data } = await apiClient.post('/interview/end', payload);
  return data;
}

export async function getInterviewHistoryApi(params?: {
  category?: string;
  difficulty?: string;
}): Promise<{ interviews: InterviewSummary[]; total: number }> {
  const { data } = await apiClient.get('/interview/history', { params });
  return data;
}

export async function getInterviewDetailApi(
  sessionId: string
): Promise<{ session: InterviewSession }> {
  const { data } = await apiClient.get(`/interview/${encodeURIComponent(sessionId)}`);
  return data;
}

export async function getAnalyticsApi(): Promise<AnalyticsData> {
  const { data } = await apiClient.get('/analytics');
  return data;
}
