import mongoose, { Schema, type Model } from 'mongoose';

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

export interface InterviewQuestionRecord {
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

export interface InterviewSessionData {
  sessionId: string;
  category: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  plannedDurationMinutes: 10 | 20 | 30;
  actualDurationSeconds: number;
  status: 'in_progress' | 'completed';
  greeting: string;
  topicIntroduction: string;
  questions: InterviewQuestionRecord[];
  overallScore: number;
  averageBreakdown: ScoreBreakdown;
  startedAt: string;
  endedAt: string | null;
}

const ScoreBreakdownSchema = new Schema<ScoreBreakdown>(
  {
    technicalAccuracy: { type: Number, default: 0 },
    conceptualUnderstanding: { type: Number, default: 0 },
    communication: { type: Number, default: 0 },
    completeness: { type: Number, default: 0 },
  },
  { _id: false }
);

const EvaluationFeedbackSchema = new Schema<EvaluationFeedback>(
  {
    overallScore: { type: Number, required: true },
    scores: { type: ScoreBreakdownSchema, required: true },
    correct: { type: [String], default: [] },
    incorrect: { type: [String], default: [] },
    missing: { type: [String], default: [] },
    howToImprove: { type: [String], default: [] },
    idealAnswer: { type: String, default: '' },
    followUpQuestion: { type: String, default: '' },
    spokenSummary: { type: String, default: '' },
  },
  { _id: false }
);

const InterviewQuestionSchema = new Schema<InterviewQuestionRecord>(
  {
    questionNumber: { type: Number, required: true },
    questionText: { type: String, required: true },
    topicTag: { type: String, default: '' },
    adaptiveLevel: { type: String, default: 'Intermediate' },
    candidateAnswer: { type: String, default: '' },
    skipped: { type: Boolean, default: false },
    evaluation: { type: EvaluationFeedbackSchema, default: null },
    askedAt: { type: String, required: true },
    answeredAt: { type: String, default: null },
  },
  { _id: false }
);

const InterviewSessionSchema = new Schema<InterviewSessionData>(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true, index: true },
    difficulty: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      required: true,
    },
    plannedDurationMinutes: {
      type: Number,
      enum: [10, 20, 30],
      required: true,
    },
    actualDurationSeconds: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['in_progress', 'completed'],
      default: 'in_progress',
      index: true,
    },
    greeting: { type: String, default: '' },
    topicIntroduction: { type: String, default: '' },
    questions: { type: [InterviewQuestionSchema], default: [] },
    overallScore: { type: Number, default: 0 },
    averageBreakdown: {
      type: ScoreBreakdownSchema,
      default: () => ({
        technicalAccuracy: 0,
        conceptualUnderstanding: 0,
        communication: 0,
        completeness: 0,
      }),
    },
    startedAt: { type: String, required: true },
    endedAt: { type: String, default: null },
  },
  { timestamps: true }
);

export const InterviewSessionModel: Model<InterviewSessionData> =
  (mongoose.models.InterviewSession as Model<InterviewSessionData>) ||
  mongoose.model<InterviewSessionData>('InterviewSession', InterviewSessionSchema);
