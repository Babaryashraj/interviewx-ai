import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  type InterviewQuestionRecord,
  type InterviewSessionData,
  type ScoreBreakdown,
} from '../models/InterviewSession.ts';
import {
  evaluateCandidateAnswer,
  generateNextQuestion,
  generateOpeningQuestion,
  getConfiguredModel,
} from '../services/geminiService.ts';
import {
  createSession,
  findSessionById,
  listSessions,
  saveSession,
} from '../services/storageService.ts';
import {
  DIFFICULTIES,
  INTERVIEW_CATEGORIES,
  isValidSessionId,
} from '../middleware/validation.ts';

function computeSessionMetrics(questions: InterviewQuestionRecord[]): {
  overallScore: number;
  averageBreakdown: ScoreBreakdown;
} {
  const evaluated = questions.filter((q) => q.evaluation !== null);
  if (evaluated.length === 0) {
    return {
      overallScore: 0,
      averageBreakdown: {
        technicalAccuracy: 0,
        conceptualUnderstanding: 0,
        communication: 0,
        completeness: 0,
      },
    };
  }

  const count = evaluated.length;
  const sumOverall = evaluated.reduce((acc, q) => acc + (q.evaluation?.overallScore ?? 0), 0);
  const sumTech = evaluated.reduce((acc, q) => acc + (q.evaluation?.scores.technicalAccuracy ?? 0), 0);
  const sumConcept = evaluated.reduce(
    (acc, q) => acc + (q.evaluation?.scores.conceptualUnderstanding ?? 0),
    0
  );
  const sumComm = evaluated.reduce((acc, q) => acc + (q.evaluation?.scores.communication ?? 0), 0);
  const sumComplete = evaluated.reduce((acc, q) => acc + (q.evaluation?.scores.completeness ?? 0), 0);

  const round1 = (n: number) => Math.round((n / count) * 10) / 10;

  return {
    overallScore: round1(sumOverall),
    averageBreakdown: {
      technicalAccuracy: round1(sumTech),
      conceptualUnderstanding: round1(sumConcept),
      communication: round1(sumComm),
      completeness: round1(sumComplete),
    },
  };
}

function getPerformanceLevel(averageScore: number, totalAnswered: number): string {
  if (totalAnswered === 0) return 'Ready to Start';
  if (averageScore >= 8.5) return 'Staff Caliber';
  if (averageScore >= 7.2) return 'Interview Ready';
  if (averageScore >= 5.5) return 'Developing';
  return 'Foundational';
}

function normalizeQuestionText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export async function startInterview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { category, difficulty, durationMinutes } = req.body as {
      category: string;
      difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
      durationMinutes: 10 | 20 | 30;
    };

    const opening = await generateOpeningQuestion({
      category,
      difficulty,
      durationMinutes,
    });

    const now = new Date().toISOString();
    const sessionId = `ix_${crypto.randomBytes(8).toString('hex')}`;

    const firstQuestion: InterviewQuestionRecord = {
      questionNumber: 1,
      questionText: opening.question,
      topicTag: opening.topicTag || category,
      adaptiveLevel: opening.adaptiveLevel || difficulty,
      candidateAnswer: '',
      skipped: false,
      evaluation: null,
      askedAt: now,
      answeredAt: null,
    };

    const session: InterviewSessionData = {
      sessionId,
      category,
      difficulty,
      plannedDurationMinutes: durationMinutes,
      actualDurationSeconds: 0,
      status: 'in_progress',
      greeting: opening.greeting,
      topicIntroduction: opening.topicIntroduction,
      questions: [firstQuestion],
      overallScore: 0,
      averageBreakdown: {
        technicalAccuracy: 0,
        conceptualUnderstanding: 0,
        communication: 0,
        completeness: 0,
      },
      startedAt: now,
      endedAt: null,
    };

    const saved = await createSession(session);

    res.status(201).json({
      session: saved,
      currentQuestion: firstQuestion,
      greeting: saved.greeting,
      topicIntroduction: saved.topicIntroduction,
      model: getConfiguredModel(),
    });
  } catch (error) {
    next(error);
  }
}

export async function generateQuestion(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { sessionId, focusPrompt } = req.body as {
      sessionId: string;
      focusPrompt?: string;
    };

    const session = await findSessionById(sessionId);
    if (!session) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    if (session.status === 'completed') {
      res.status(400).json({ error: 'Cannot generate questions for a completed interview.' });
      return;
    }

    const safeFocus =
      typeof focusPrompt === 'string' ? focusPrompt.trim().slice(0, 300) : undefined;

    const generated = await generateNextQuestion({
      category: session.category,
      difficulty: session.difficulty,
      history: session.questions,
      focusPrompt: safeFocus,
    });

    const nextNumber = session.questions.length + 1;
    const questionRecord: InterviewQuestionRecord = {
      questionNumber: nextNumber,
      questionText: generated.question,
      topicTag: generated.topicTag || session.category,
      adaptiveLevel: generated.adaptiveLevel || session.difficulty,
      candidateAnswer: '',
      skipped: false,
      evaluation: null,
      askedAt: new Date().toISOString(),
      answeredAt: null,
    };

    session.questions.push(questionRecord);
    const updated = await saveSession(session);

    res.json({
      session: updated,
      currentQuestion: questionRecord,
      transitionNote: generated.transitionNote,
    });
  } catch (error) {
    next(error);
  }
}

export async function evaluateAnswer(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { sessionId, answer, questionNumber } = req.body as {
      sessionId: string;
      answer: string;
      questionNumber?: number;
    };

    const session = await findSessionById(sessionId);
    if (!session) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    if (session.status === 'completed') {
      res.status(400).json({ error: 'This interview session has already ended.' });
      return;
    }

    const targetIndex =
      questionNumber !== undefined
        ? session.questions.findIndex((q) => q.questionNumber === Number(questionNumber))
        : session.questions.length - 1;

    if (targetIndex < 0 || !session.questions[targetIndex]) {
      res.status(404).json({ error: 'Question not found in this interview session.' });
      return;
    }

    const targetQuestion = session.questions[targetIndex];
    const cleanAnswer = answer.trim();

    const evaluation = await evaluateCandidateAnswer({
      category: session.category,
      difficulty: session.difficulty,
      question: targetQuestion.questionText,
      answer: cleanAnswer,
      history: session.questions.slice(0, targetIndex + 1),
    });

    targetQuestion.candidateAnswer = cleanAnswer;
    targetQuestion.skipped = false;
    targetQuestion.evaluation = evaluation;
    targetQuestion.answeredAt = new Date().toISOString();

    const metrics = computeSessionMetrics(session.questions);
    session.overallScore = metrics.overallScore;
    session.averageBreakdown = metrics.averageBreakdown;
    session.actualDurationSeconds = Math.max(
      1,
      Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1000)
    );

    const updated = await saveSession(session);

    res.json({
      session: updated,
      question: targetQuestion,
      evaluation,
    });
  } catch (error) {
    next(error);
  }
}

export async function nextQuestion(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { sessionId, skip, useFollowUp } = req.body as {
      sessionId: string;
      skip?: boolean;
      useFollowUp?: boolean;
    };

    const session = await findSessionById(sessionId);
    if (!session) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    if (session.status === 'completed') {
      res.status(400).json({ error: 'This interview session has already ended.' });
      return;
    }

    const current = session.questions[session.questions.length - 1];
    if (skip && current && !current.evaluation) {
      current.skipped = true;
      current.answeredAt = new Date().toISOString();
    }

    const existingNormalized = new Set(
      session.questions.map((q) => normalizeQuestionText(q.questionText))
    );

    let generated = await generateNextQuestion({
      category: session.category,
      difficulty: session.difficulty,
      history: session.questions,
      useFollowUp: Boolean(useFollowUp),
      skippedPrevious: Boolean(skip),
    });

    // Guard against rare accidental duplicate phrasing
    if (existingNormalized.has(normalizeQuestionText(generated.question))) {
      generated = await generateNextQuestion({
        category: session.category,
        difficulty: session.difficulty,
        history: session.questions,
        focusPrompt:
          'Choose a completely distinct concept or practical engineering scenario not yet discussed in this session.',
      });
    }

    const newRecord: InterviewQuestionRecord = {
      questionNumber: session.questions.length + 1,
      questionText: generated.question,
      topicTag: generated.topicTag || session.category,
      adaptiveLevel: generated.adaptiveLevel || session.difficulty,
      candidateAnswer: '',
      skipped: false,
      evaluation: null,
      askedAt: new Date().toISOString(),
      answeredAt: null,
    };

    session.questions.push(newRecord);
    session.actualDurationSeconds = Math.max(
      1,
      Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1000)
    );

    const updated = await saveSession(session);

    res.json({
      session: updated,
      currentQuestion: newRecord,
      transitionNote: generated.transitionNote,
    });
  } catch (error) {
    next(error);
  }
}

export async function endInterview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { sessionId, elapsedSeconds } = req.body as {
      sessionId: string;
      elapsedSeconds?: number;
    };

    const session = await findSessionById(sessionId);
    if (!session) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    // Drop a trailing untouched question if user ends right after advancing without answering
    if (session.questions.length > 1) {
      const last = session.questions[session.questions.length - 1];
      if (!last.candidateAnswer && !last.evaluation && !last.skipped) {
        session.questions.pop();
      }
    }

    const metrics = computeSessionMetrics(session.questions);
    session.overallScore = metrics.overallScore;
    session.averageBreakdown = metrics.averageBreakdown;
    session.status = 'completed';
    session.endedAt = new Date().toISOString();

    const computedElapsed = Math.max(
      1,
      Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1000)
    );
    const clientElapsed = Number(elapsedSeconds);
    session.actualDurationSeconds =
      Number.isFinite(clientElapsed) && clientElapsed > 0 && clientElapsed < 86400
        ? Math.round(clientElapsed)
        : computedElapsed;

    const updated = await saveSession(session);

    res.json({
      session: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function getInterviewHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const categoryQuery =
      typeof req.query.category === 'string' &&
      INTERVIEW_CATEGORIES.includes(req.query.category as (typeof INTERVIEW_CATEGORIES)[number])
        ? req.query.category
        : undefined;

    const difficultyQuery =
      typeof req.query.difficulty === 'string' &&
      DIFFICULTIES.includes(req.query.difficulty as (typeof DIFFICULTIES)[number])
        ? req.query.difficulty
        : undefined;

    const sessions = await listSessions({
      category: categoryQuery,
      difficulty: difficultyQuery,
    });

    const summaries = sessions.map((s) => {
      const answeredCount = s.questions.filter((q) => q.evaluation !== null).length;
      return {
        sessionId: s.sessionId,
        category: s.category,
        difficulty: s.difficulty,
        plannedDurationMinutes: s.plannedDurationMinutes,
        actualDurationSeconds: s.actualDurationSeconds,
        status: s.status,
        overallScore: s.overallScore,
        averageBreakdown: s.averageBreakdown,
        totalQuestions: s.questions.length,
        answeredQuestions: answeredCount,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
      };
    });

    res.json({
      interviews: summaries,
      total: summaries.length,
    });
  } catch (error) {
    next(error);
  }
}

export async function getInterviewById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    if (!isValidSessionId(id)) {
      res.status(400).json({ error: 'Invalid interview ID format.' });
      return;
    }

    const session = await findSessionById(id);
    if (!session) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    res.json({ session });
  } catch (error) {
    next(error);
  }
}

export async function getAnalytics(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const allSessions = await listSessions();
    const completedSessions = allSessions.filter((s) => s.status === 'completed');

    let totalQuestionsAnswered = 0;
    let scoreSum = 0;
    let scoredSessionCount = 0;

    const topicMap = new Map<
      string,
      { category: string; scoreSum: number; count: number; questionsAnswered: number }
    >();

    for (const session of allSessions) {
      const evaluatedQuestions = session.questions.filter((q) => q.evaluation !== null);
      totalQuestionsAnswered += evaluatedQuestions.length;

      if (evaluatedQuestions.length > 0) {
        scoreSum += session.overallScore;
        scoredSessionCount += 1;

        const existing = topicMap.get(session.category) ?? {
          category: session.category,
          scoreSum: 0,
          count: 0,
          questionsAnswered: 0,
        };
        existing.scoreSum += session.overallScore;
        existing.count += 1;
        existing.questionsAnswered += evaluatedQuestions.length;
        topicMap.set(session.category, existing);
      }
    }

    const averageScore =
      scoredSessionCount > 0
        ? Math.round((scoreSum / scoredSessionCount) * 10) / 10
        : 0;

    const topicPerformance = Array.from(topicMap.values())
      .map((item) => ({
        category: item.category,
        averageScore: Math.round((item.scoreSum / item.count) * 10) / 10,
        interviews: item.count,
        questionsAnswered: item.questionsAnswered,
      }))
      .sort((a, b) => b.averageScore - a.averageScore);

    const strongAreas = topicPerformance
      .filter((t) => t.averageScore >= 7)
      .slice(0, 4);

    const weakAreas = [...topicPerformance]
      .filter((t) => t.averageScore < 7)
      .sort((a, b) => a.averageScore - b.averageScore)
      .slice(0, 4);

    const improvementOverTime = [...allSessions]
      .filter((s) => s.questions.some((q) => q.evaluation !== null))
      .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime())
      .map((s, index) => ({
        index: index + 1,
        sessionId: s.sessionId,
        date: s.startedAt,
        category: s.category,
        difficulty: s.difficulty,
        score: s.overallScore,
      }));

    const performanceLevel = getPerformanceLevel(averageScore, totalQuestionsAnswered);

    res.json({
      totalInterviewsCompleted: completedSessions.length,
      totalSessionsRecorded: allSessions.length,
      averageScore,
      questionsAnswered: totalQuestionsAnswered,
      performanceLevel,
      topicPerformance,
      strongAreas,
      weakAreas,
      improvementOverTime,
    });
  } catch (error) {
    next(error);
  }
}
