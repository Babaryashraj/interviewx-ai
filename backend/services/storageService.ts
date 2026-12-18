import fs from 'fs';
import os from 'os';
import path from 'path';
import { isMongoConnected } from '../config/db.ts';
import {
  InterviewSessionModel,
  type InterviewSessionData,
} from '../models/InterviewSession.ts';

function resolveDataDir(): string {
  if (process.env.DATA_DIR?.trim()) {
    return path.resolve(process.env.DATA_DIR.trim());
  }
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'interviewx-ai-data');
  }
  return path.resolve(process.cwd(), 'backend', 'data');
}

const DATA_DIR = resolveDataDir();
const DATA_FILE = path.resolve(DATA_DIR, 'interviews.json');

function ensureLocalStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '[]', 'utf-8');
  }
}

function readLocalSessions(): InterviewSessionData[] {
  ensureLocalStore();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as InterviewSessionData[]) : [];
  } catch {
    return [];
  }
}

function writeLocalSessions(sessions: InterviewSessionData[]): void {
  ensureLocalStore();
  const tempFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(sessions, null, 2), 'utf-8');
  fs.renameSync(tempFile, DATA_FILE);
}

function sanitizeDoc(doc: InterviewSessionData): InterviewSessionData {
  return {
    sessionId: doc.sessionId,
    category: doc.category,
    difficulty: doc.difficulty,
    plannedDurationMinutes: doc.plannedDurationMinutes,
    actualDurationSeconds: doc.actualDurationSeconds ?? 0,
    status: doc.status,
    greeting: doc.greeting ?? '',
    topicIntroduction: doc.topicIntroduction ?? '',
    questions: Array.isArray(doc.questions) ? doc.questions : [],
    overallScore: Number(doc.overallScore ?? 0),
    averageBreakdown: doc.averageBreakdown ?? {
      technicalAccuracy: 0,
      conceptualUnderstanding: 0,
      communication: 0,
      completeness: 0,
    },
    startedAt: doc.startedAt,
    endedAt: doc.endedAt ?? null,
  };
}

export async function createSession(
  session: InterviewSessionData
): Promise<InterviewSessionData> {
  if (isMongoConnected()) {
    const created = await InterviewSessionModel.create(session);
    return sanitizeDoc(created.toObject());
  }

  const sessions = readLocalSessions();
  sessions.unshift(session);
  writeLocalSessions(sessions);
  return sanitizeDoc(session);
}

export async function findSessionById(
  sessionId: string
): Promise<InterviewSessionData | null> {
  if (isMongoConnected()) {
    const doc = await InterviewSessionModel.findOne({ sessionId }).lean();
    return doc ? sanitizeDoc(doc as InterviewSessionData) : null;
  }

  const sessions = readLocalSessions();
  const found = sessions.find((s) => s.sessionId === sessionId);
  return found ? sanitizeDoc(found) : null;
}

export async function saveSession(
  session: InterviewSessionData
): Promise<InterviewSessionData> {
  if (isMongoConnected()) {
    const updated = await InterviewSessionModel.findOneAndUpdate(
      { sessionId: session.sessionId },
      { $set: sanitizeDoc(session) },
      { new: true, upsert: true }
    ).lean();
    return sanitizeDoc(updated as InterviewSessionData);
  }

  const sessions = readLocalSessions();
  const idx = sessions.findIndex((s) => s.sessionId === session.sessionId);
  const clean = sanitizeDoc(session);
  if (idx >= 0) {
    sessions[idx] = clean;
  } else {
    sessions.unshift(clean);
  }
  writeLocalSessions(sessions);
  return clean;
}

export async function listSessions(filters?: {
  category?: string;
  difficulty?: string;
  status?: string;
}): Promise<InterviewSessionData[]> {
  if (isMongoConnected()) {
    const query: Record<string, string> = {};
    if (filters?.category) query.category = filters.category;
    if (filters?.difficulty) query.difficulty = filters.difficulty;
    if (filters?.status) query.status = filters.status;

    const docs = await InterviewSessionModel.find(query)
      .sort({ startedAt: -1 })
      .lean();
    return docs.map((d) => sanitizeDoc(d as InterviewSessionData));
  }

  let sessions = readLocalSessions();
  if (filters?.category) {
    sessions = sessions.filter((s) => s.category === filters.category);
  }
  if (filters?.difficulty) {
    sessions = sessions.filter((s) => s.difficulty === filters.difficulty);
  }
  if (filters?.status) {
    sessions = sessions.filter((s) => s.status === filters.status);
  }

  return sessions
    .map(sanitizeDoc)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
}
