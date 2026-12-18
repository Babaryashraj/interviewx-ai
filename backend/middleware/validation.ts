import type { NextFunction, Request, Response } from 'express';

export const INTERVIEW_CATEGORIES = [
  'Machine Learning',
  'Deep Learning',
  'Artificial Intelligence',
  'Python',
  'Java',
  'Data Structures and Algorithms',
  'DBMS',
  'Operating Systems',
  'Computer Networks',
  'Full Stack Development',
  'MERN Stack',
  'HR Interview',
  'Project-Based Interview',
  'Mixed Technical Interview',
] as const;

export const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'] as const;
export const DURATIONS = [10, 20, 30] as const;

const SESSION_ID_PATTERN = /^[a-zA-Z0-9_-]{6,64}$/;

export function isValidSessionId(value: unknown): value is string {
  return typeof value === 'string' && SESSION_ID_PATTERN.test(value);
}

export function validateStartPayload(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const { category, difficulty, durationMinutes } = req.body ?? {};

  if (
    typeof category !== 'string' ||
    !INTERVIEW_CATEGORIES.includes(category as (typeof INTERVIEW_CATEGORIES)[number])
  ) {
    res.status(400).json({
      error: 'Please select a valid interview category.',
    });
    return;
  }

  if (
    typeof difficulty !== 'string' ||
    !DIFFICULTIES.includes(difficulty as (typeof DIFFICULTIES)[number])
  ) {
    res.status(400).json({
      error: 'Please select a valid difficulty (Beginner, Intermediate, or Advanced).',
    });
    return;
  }

  const parsedDuration = Number(durationMinutes);
  if (!DURATIONS.includes(parsedDuration as (typeof DURATIONS)[number])) {
    res.status(400).json({
      error: 'Please select a valid duration (10, 20, or 30 minutes).',
    });
    return;
  }

  req.body = {
    category,
    difficulty,
    durationMinutes: parsedDuration,
  };
  next();
}

export function validateSessionIdInBody(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const { sessionId } = req.body ?? {};
  if (!isValidSessionId(sessionId)) {
    res.status(400).json({ error: 'Invalid or missing sessionId.' });
    return;
  }
  next();
}

export function validateEvaluatePayload(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const { sessionId, answer, questionNumber } = req.body ?? {};

  if (!isValidSessionId(sessionId)) {
    res.status(400).json({ error: 'Invalid or missing sessionId.' });
    return;
  }

  if (typeof answer !== 'string' || answer.trim().length < 2) {
    res.status(400).json({
      error: 'Please provide an answer before submitting.',
    });
    return;
  }

  if (answer.length > 12000) {
    res.status(400).json({
      error: 'Answer exceeds maximum allowed length (12,000 characters).',
    });
    return;
  }

  if (questionNumber !== undefined && (!Number.isInteger(Number(questionNumber)) || Number(questionNumber) < 1)) {
    res.status(400).json({ error: 'Invalid questionNumber.' });
    return;
  }

  next();
}

export function errorHandler(
  err: Error & { statusCode?: number },
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  console.error(`[API Error ${statusCode}]`, err.message);
  res.status(statusCode).json({
    error: err.message || 'An unexpected server error occurred.',
  });
}
