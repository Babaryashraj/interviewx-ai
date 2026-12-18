import { GoogleGenAI } from '@google/genai';
import type {
  EvaluationFeedback,
  InterviewQuestionRecord,
} from '../models/InterviewSession.ts';

export const INTERVIEWER_SYSTEM_PROMPT = `You are a highly experienced technical interviewer at a leading technology company.

You are conducting a real technical interview with a candidate.

Your responsibilities:

1. Ask only one question at a time.
2. Never reveal the answer before the candidate responds.
3. Ask relevant follow-up questions based on the candidate's previous answer.
4. Evaluate answers based on technical correctness, conceptual understanding, clarity, and practical knowledge.
5. Identify incorrect statements and misconceptions.
6. Never give fake positive feedback.
7. Be strict but fair.
8. Ask questions progressively based on the candidate's performance.
9. Adapt question difficulty according to the candidate's knowledge.
10. Ask practical, scenario-based, and conceptual questions.
11. Maintain interview context throughout the session.
12. Behave like a real technical interviewer, not a generic chatbot.

After every answer, evaluate:

- Technical accuracy (0-10)
- Conceptual understanding (0-10)
- Communication (0-10)
- Completeness (0-10)

Provide:

- Overall score out of 10.
- What was correct.
- What was incorrect.
- What was missing.
- How to improve.
- An ideal interview-ready answer.
- One possible follow-up question.

Return structured JSON responses.`;

const DEFAULT_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add a valid Gemini API key in Settings > Secrets or your environment file.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function getConfiguredModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

async function runStructuredInteraction<T>(
  prompt: string,
  schema: Record<string, unknown>,
  maxRetries = 2
): Promise<T> {
  const ai = getGeminiClient();
  const model = getConfiguredModel();
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model,
        input: prompt,
        system_instruction: INTERVIEWER_SYSTEM_PROMPT,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error('Empty response received from Gemini.');
      }

      return JSON.parse(rawText) as T;
    } catch (error) {
      lastError = error;
      const errMsg = error instanceof Error ? error.message : String(error);
      const isRetryable =
        errMsg.includes('429') ||
        errMsg.includes('503') ||
        errMsg.includes('500') ||
        errMsg.includes('UNAVAILABLE') ||
        errMsg.includes('fetch failed');

      if (!isRetryable || attempt === maxRetries) {
        break;
      }

      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  const message =
    lastError instanceof Error ? lastError.message : 'Failed to communicate with Gemini API.';
  const wrapped = new Error(message) as Error & { statusCode?: number };
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
    wrapped.statusCode = 403;
  } else if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    wrapped.statusCode = 429;
  } else {
    wrapped.statusCode = 502;
  }
  throw wrapped;
}

export interface OpeningResult {
  greeting: string;
  topicIntroduction: string;
  question: string;
  topicTag: string;
  adaptiveLevel: string;
}

export async function generateOpeningQuestion(params: {
  category: string;
  difficulty: string;
  durationMinutes: number;
}): Promise<OpeningResult> {
  const prompt = `Start a live technical interview session now.
Interview Category: ${params.category}
Target Difficulty: ${params.difficulty}
Planned Duration: ${params.durationMinutes} minutes

Generate:
1. A concise, warm, professional greeting as a senior human technical interviewer (1-2 sentences, suitable to be spoken aloud).
2. A crisp 1-sentence introduction of the interview focus and format.
3. Question 1: A realistic, non-trivial opening interview question appropriate for ${params.category} at ${params.difficulty} difficulty. Keep the question clear, focused, and spoken-voice friendly (no markdown lists or code walls unless essential).
4. A short topicTag (2-4 words) naming the subtopic tested.
5. adaptiveLevel matching "${params.difficulty}".`;

  const schema = {
    type: 'object',
    properties: {
      greeting: { type: 'string' },
      topicIntroduction: { type: 'string' },
      question: { type: 'string' },
      topicTag: { type: 'string' },
      adaptiveLevel: { type: 'string' },
    },
    required: ['greeting', 'topicIntroduction', 'question', 'topicTag', 'adaptiveLevel'],
  };

  return runStructuredInteraction<OpeningResult>(prompt, schema);
}

export interface NextQuestionResult {
  transitionNote: string;
  question: string;
  topicTag: string;
  adaptiveLevel: string;
}

export async function generateNextQuestion(params: {
  category: string;
  difficulty: string;
  history: InterviewQuestionRecord[];
  useFollowUp?: boolean;
  skippedPrevious?: boolean;
  focusPrompt?: string;
}): Promise<NextQuestionResult> {
  const askedQuestions = params.history.map((q) => `Q${q.questionNumber}: ${q.questionText}`);
  const historySummary = params.history
    .map((q) => {
      const scoreInfo = q.evaluation
        ? `Score: ${q.evaluation.overallScore}/10 (Tech: ${q.evaluation.scores.technicalAccuracy}, Concept: ${q.evaluation.scores.conceptualUnderstanding})`
        : q.skipped
          ? 'Skipped by candidate'
          : 'Unanswered';
      return [
        `Question ${q.questionNumber} [${q.topicTag}]: ${q.questionText}`,
        `Candidate Answer: ${q.candidateAnswer || '(Skipped)'}`,
        `Outcome: ${scoreInfo}`,
        q.evaluation?.missing?.length
          ? `Key gaps: ${q.evaluation.missing.join('; ')}`
          : '',
        q.evaluation?.followUpQuestion
          ? `Suggested follow-up: ${q.evaluation.followUpQuestion}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n---\n\n');

  const lastQuestion = params.history[params.history.length - 1];
  const lastScore = lastQuestion?.evaluation?.overallScore ?? null;
  let adaptationGuidance = `Maintain ${params.difficulty} difficulty.`;
  if (lastScore !== null) {
    if (lastScore >= 8) {
      adaptationGuidance =
        'The candidate answered strongly (>=8/10). Progressively increase depth, introduce an edge case, architecture trade-off, or deeper scenario.';
    } else if (lastScore <= 4) {
      adaptationGuidance =
        'The candidate struggled (<=4/10). Step down slightly to probe core fundamentals clearly before escalating again.';
    } else {
      adaptationGuidance =
        'The candidate gave a partial answer (5-7/10). Probe either a practical scenario or a fresh subtopic at steady difficulty.';
    }
  }

  const modeInstruction = params.useFollowUp
    ? 'Ask a sharp, natural follow-up question directly probing the candidate’s previous answer or missing nuance.'
    : params.skippedPrevious
      ? 'The candidate skipped the previous question. Acknowledge briefly without judgment and pivot to a different subtopic.'
      : params.focusPrompt
        ? `Incorporate this specific interviewer focus: ${params.focusPrompt}`
        : 'Progress naturally to the next interview question covering either a logical follow-up or a distinct important subtopic.';

  const prompt = `Continue the live technical interview.
Category: ${params.category}
Base Difficulty: ${params.difficulty}
Next Question Number: ${params.history.length + 1}

Adaptation Guidance: ${adaptationGuidance}
Directive: ${modeInstruction}

STRICT NON-REPETITION RULE:
You MUST NOT repeat, paraphrase, or ask a duplicate of ANY of these previously asked questions:
${askedQuestions.length > 0 ? askedQuestions.join('\n') : '(None yet)'}

Full Interview Context So Far:
${historySummary || '(No prior turns)'}

Return:
- transitionNote: A brief 1-sentence spoken transition from the interviewer before asking the next question.
- question: Exactly ONE clear, realistic interview question (spoken-voice friendly, no answer hints).
- topicTag: 2-4 word subtopic label.
- adaptiveLevel: "Beginner", "Intermediate", or "Advanced" reflecting this question's actual level.`;

  const schema = {
    type: 'object',
    properties: {
      transitionNote: { type: 'string' },
      question: { type: 'string' },
      topicTag: { type: 'string' },
      adaptiveLevel: { type: 'string' },
    },
    required: ['transitionNote', 'question', 'topicTag', 'adaptiveLevel'],
  };

  return runStructuredInteraction<NextQuestionResult>(prompt, schema);
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(10, Math.round(value * 10) / 10));
}

export async function evaluateCandidateAnswer(params: {
  category: string;
  difficulty: string;
  question: string;
  answer: string;
  history: InterviewQuestionRecord[];
}): Promise<EvaluationFeedback> {
  const priorContext = params.history
    .slice(0, -1)
    .map(
      (q) =>
        `Q${q.questionNumber}: ${q.questionText}\nAnswer: ${q.candidateAnswer || '(Skipped)'}\nScore: ${q.evaluation?.overallScore ?? 'N/A'}/10`
    )
    .join('\n\n');

  const prompt = `Evaluate the candidate's response strictly, fairly, and honestly. Never give fake praise if the answer is vague, wrong, or incomplete.

Interview Category: ${params.category}
Difficulty: ${params.difficulty}

Prior Session Context:
${priorContext || 'This is the first question of the interview.'}

Current Question:
${params.question}

Candidate Answer:
${params.answer}

Evaluate carefully and return structured JSON with:
- technicalAccuracy: number from 0 to 10
- conceptualUnderstanding: number from 0 to 10
- communication: number from 0 to 10
- completeness: number from 0 to 10
- overallScore: number from 0 to 10 (weighted realistic overall score)
- correct: array of concise bullet strings stating what the candidate got right (can be empty if nothing was accurate)
- incorrect: array of concise bullet strings identifying any technical inaccuracies or misconceptions (empty array if none)
- missing: array of concise bullet strings identifying important omitted concepts, edge cases, units, or practical details
- howToImprove: array of concrete, actionable improvement tips
- idealAnswer: a thorough, crisp, interview-ready model answer a strong candidate would deliver
- followUpQuestion: one sharp, relevant follow-up question probing deeper into this topic
- spokenSummary: 1-2 natural spoken sentences summarizing the evaluation as a real interviewer (e.g. score + main strength or gap) suitable for text-to-speech.`;

  const schema = {
    type: 'object',
    properties: {
      technicalAccuracy: { type: 'number' },
      conceptualUnderstanding: { type: 'number' },
      communication: { type: 'number' },
      completeness: { type: 'number' },
      overallScore: { type: 'number' },
      correct: { type: 'array', items: { type: 'string' } },
      incorrect: { type: 'array', items: { type: 'string' } },
      missing: { type: 'array', items: { type: 'string' } },
      howToImprove: { type: 'array', items: { type: 'string' } },
      idealAnswer: { type: 'string' },
      followUpQuestion: { type: 'string' },
      spokenSummary: { type: 'string' },
    },
    required: [
      'technicalAccuracy',
      'conceptualUnderstanding',
      'communication',
      'completeness',
      'overallScore',
      'correct',
      'incorrect',
      'missing',
      'howToImprove',
      'idealAnswer',
      'followUpQuestion',
      'spokenSummary',
    ],
  };

  interface RawEvaluation {
    technicalAccuracy: number;
    conceptualUnderstanding: number;
    communication: number;
    completeness: number;
    overallScore: number;
    correct: string[];
    incorrect: string[];
    missing: string[];
    howToImprove: string[];
    idealAnswer: string;
    followUpQuestion: string;
    spokenSummary: string;
  }

  const raw = await runStructuredInteraction<RawEvaluation>(prompt, schema);

  return {
    overallScore: clampScore(raw.overallScore),
    scores: {
      technicalAccuracy: clampScore(raw.technicalAccuracy),
      conceptualUnderstanding: clampScore(raw.conceptualUnderstanding),
      communication: clampScore(raw.communication),
      completeness: clampScore(raw.completeness),
    },
    correct: Array.isArray(raw.correct) ? raw.correct.filter(Boolean) : [],
    incorrect: Array.isArray(raw.incorrect) ? raw.incorrect.filter(Boolean) : [],
    missing: Array.isArray(raw.missing) ? raw.missing.filter(Boolean) : [],
    howToImprove: Array.isArray(raw.howToImprove) ? raw.howToImprove.filter(Boolean) : [],
    idealAnswer: typeof raw.idealAnswer === 'string' ? raw.idealAnswer.trim() : '',
    followUpQuestion: typeof raw.followUpQuestion === 'string' ? raw.followUpQuestion.trim() : '',
    spokenSummary: typeof raw.spokenSummary === 'string' ? raw.spokenSummary.trim() : '',
  };
}
