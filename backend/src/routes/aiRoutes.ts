import { Router, Request, Response } from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config/environment';
import { logger } from '../config/logger';
import { authenticate } from '../middleware/auth';

const router = Router();

const QUESTION_TYPES = ['MULTIPLE_CHOICE', 'TRUE_FALSE'] as const;
type AiQuestionType = (typeof QUESTION_TYPES)[number];

interface GeneratedQuestion {
  questionText: string;
  questionType: AiQuestionType;
  options: string[];
  correctAnswer: string | boolean;
  explanation: string;
  difficulty: number;
}

function buildPrompt(topic: string, difficulty: number, count: number, type: AiQuestionType): string {
  const shape = type === 'TRUE_FALSE'
    ? '"options": ["True", "False"], "correctAnswer": "True"'
    : '"options": ["a", "b", "c", "d"], "correctAnswer": "<exactly one of the options>"';
  return `Generate ${count} quiz questions about "${topic}" at difficulty ${difficulty} (1=easy .. 5=expert).
Return ONLY a JSON array. Each item: {"questionText": "...", "questionType": "${type}", ${shape}, "explanation": "..."}.
Rules: correctAnswer must be copied verbatim from options; vary the correct option position; no markdown.`;
}

function normalize(raw: any, type: AiQuestionType, difficulty: number): GeneratedQuestion | null {
  if (!raw || typeof raw.questionText !== 'string') return null;
  const options: string[] = type === 'TRUE_FALSE'
    ? ['True', 'False']
    : Array.isArray(raw.options) ? raw.options.map(String) : [];
  if (options.length < 2) return null;

  let answer = raw.correctAnswer;
  if (typeof answer === 'number') answer = options[answer];
  const match = options.find(o => String(o).trim().toLowerCase() === String(answer).trim().toLowerCase());
  if (!match) return null;

  return {
    questionText: raw.questionText,
    questionType: type,
    options,
    correctAnswer: match,
    explanation: typeof raw.explanation === 'string' ? raw.explanation : '',
    difficulty,
  };
}

router.post('/generate/questions', authenticate, async (req: Request, res: Response) => {
  const topic = String(req.body.topic || '').trim();
  const difficulty = Math.min(5, Math.max(1, Number(req.body.difficulty) || 2));
  const count = Math.min(config.AI.MAX_QUESTIONS_PER_BATCH, Math.max(1, Number(req.body.count) || 5));
  const questionType: AiQuestionType = QUESTION_TYPES.includes(req.body.questionType) ? req.body.questionType : 'MULTIPLE_CHOICE';

  if (!topic) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'topic is required' } });
  }
  if (!config.AI.GOOGLE_API_KEY) {
    return res.status(503).json({ success: false, error: { code: 'AI_NOT_CONFIGURED', message: 'Set GOOGLE_API_KEY in backend/.env to enable AI question generation' } });
  }

  try {
    const model = new GoogleGenerativeAI(config.AI.GOOGLE_API_KEY).getGenerativeModel({ model: config.AI.DEFAULT_MODEL });
    const result = await model.generateContent(buildPrompt(topic, difficulty, count, questionType));
    const text = result.response.text().replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(text);
    const questions = (Array.isArray(parsed) ? parsed : [parsed])
      .map(q => normalize(q, questionType, difficulty))
      .filter((q): q is GeneratedQuestion => q !== null);

    if (questions.length === 0) {
      return res.status(502).json({ success: false, error: { code: 'AI_BAD_RESPONSE', message: 'AI returned no usable questions' } });
    }

    return res.json({
      success: true,
      data: { questions, totalGenerated: questions.length, model: config.AI.DEFAULT_MODEL, provider: 'google' },
    });
  } catch (error) {
    logger.error('AI question generation failed', { error: error instanceof Error ? error.message : String(error) });
    return res.status(502).json({ success: false, error: { code: 'AI_GENERATION_ERROR', message: 'Failed to generate AI questions' } });
  }
});

export default router;
