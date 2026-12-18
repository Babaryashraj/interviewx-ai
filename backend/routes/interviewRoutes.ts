import { Router } from 'express';
import {
  endInterview,
  evaluateAnswer,
  generateQuestion,
  getAnalytics,
  getInterviewById,
  getInterviewHistory,
  nextQuestion,
  startInterview,
} from '../controllers/interviewController.ts';
import {
  validateEvaluatePayload,
  validateSessionIdInBody,
  validateStartPayload,
} from '../middleware/validation.ts';

const router = Router();

router.post('/interview/start', validateStartPayload, startInterview);
router.post('/interview/question', validateSessionIdInBody, generateQuestion);
router.post('/interview/evaluate', validateEvaluatePayload, evaluateAnswer);
router.post('/interview/next', validateSessionIdInBody, nextQuestion);
router.post('/interview/end', validateSessionIdInBody, endInterview);

router.get('/interview/history', getInterviewHistory);
router.get('/interview/:id', getInterviewById);

router.get('/analytics', getAnalytics);

export default router;
