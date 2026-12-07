import { isAnswerCorrect } from '@/utils/answer';
import { 
  QuizSession, 
  QuizAnswer, 
  QuizResult, 
  UserStatistics, 
  QuizSessionStatus,
  QuestionType,
  Question
} from '@prisma/client';
import { prisma } from '@/config/database';
import { HttpError } from '@/utils/httpError';
import { logger } from '@/config/logger';
import {
  QuizConfiguration,
  CreateQuizSessionRequest,
  QuizSessionResponse,
  QuizSessionSummary,
  QuizQuestion,
  SubmitAnswerRequest,
  SubmitAnswerResponse,
  QuestionSelectionCriteria,
  QuestionPool,
  ScoringConfiguration,
  ScoreCalculation,
  DEFAULT_SCORING_CONFIG,
  SESSION_EXPIRY_HOURS,
  MAX_CONCURRENT_SESSIONS,
  DIFFICULTY_NAMES,
} from '@/types/quiz';
import { QuizResultsService } from './quizResultsService';

export class QuizSessionService {
  private readonly scoringConfig: ScoringConfiguration;
  private readonly quizResultsService: QuizResultsService;

  constructor(
    scoringConfig: ScoringConfiguration = DEFAULT_SCORING_CONFIG,
    quizResultsService?: QuizResultsService
  ) {
    this.scoringConfig = scoringConfig;
    this.quizResultsService = quizResultsService || new QuizResultsService();
  }

  /**
   * Create a new quiz session
   */
  async createSession(
    userId: string, 
    config: CreateQuizSessionRequest
  ): Promise<QuizSessionResponse> {
    try {
      // Validate user exists and check concurrent session limit
      await this.validateUserAndSessionLimits(userId);

      // Validate configuration
      this.validateQuizConfiguration(config);

      // Select questions for the quiz
      const questionPool = await this.selectQuestionsForQuiz({
        categoryIds: config.categoryIds,
        difficultyLevels: config.difficultyLevels,
        questionTypes: config.questionTypes,
        count: config.totalQuestions,
        userId,
      });

      // Adjust total questions to available questions if there aren't enough
      let actualTotalQuestions = config.totalQuestions;
      if (questionPool.questions.length < config.totalQuestions) {
        actualTotalQuestions = questionPool.questions.length;
        logger.info('Adjusting quiz questions to available count', { 
          requested: config.totalQuestions, 
          available: questionPool.questions.length 
        });
        
        // Ensure we have at least 1 question
        if (actualTotalQuestions < 1) {
          throw new HttpError(422, `No questions available for the selected criteria. Please select different categories or criteria.`, 'NO_QUESTIONS');
        }
      }

      // Shuffle questions if requested, then take only what we need
      const allQuestionIds = config.shuffleQuestions 
        ? this.shuffleArray(questionPool.questions.map(q => q.id))
        : questionPool.questions.map(q => q.id);
      
      const questionIds = allQuestionIds.slice(0, actualTotalQuestions);

      // Calculate expiration time
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + SESSION_EXPIRY_HOURS);

      // Create the session
      const session = await prisma.quizSession.create({
        data: {
          userId,
          title: config.title,
          description: config.description,
          totalQuestions: actualTotalQuestions,
          timePerQuestion: config.timePerQuestion,
          totalTimeLimit: config.totalTimeLimit,
          categoryIds: config.categoryIds,
          difficultyLevels: config.difficultyLevels,
          questionTypes: config.questionTypes,
          shuffleQuestions: config.shuffleQuestions,
          allowPause: config.allowPause,
          showExplanations: config.showExplanations,
          questionIds,
          expiresAt,
          status: QuizSessionStatus.CREATED,
        },
      });

      logger.info('Quiz session created', { 
        sessionId: session.id, 
        userId, 
        totalQuestions: actualTotalQuestions,
        requestedQuestions: config.totalQuestions
      });

      return this.mapSessionToResponse(session);
    } catch (error) {
      logger.error('Error creating quiz session', { userId, config, error });
      throw error;
    }
  }

  /**
   * Start a quiz session
   */
  async startSession(sessionId: string, userId: string): Promise<QuizSessionResponse> {
    try {
      const session = await this.getSessionWithValidation(sessionId, userId);

      // Idempotent: a repeated start (double click, reload) returns the running session
      if (session.status === QuizSessionStatus.IN_PROGRESS || session.status === QuizSessionStatus.PAUSED) {
        return this.mapSessionToResponse(session);
      }

      if (session.status !== QuizSessionStatus.CREATED) {
        throw new HttpError(409, `Cannot start session in status: ${session.status}`, 'INVALID_SESSION_STATE');
      }

      const updatedSession = await prisma.quizSession.update({
        where: { id: sessionId },
        data: {
          status: QuizSessionStatus.IN_PROGRESS,
          startedAt: new Date(),
        },
      });

      // Update user statistics
      await this.incrementUserStatistic(userId, 'totalQuizzesStarted', 1);

      logger.info('Quiz session started', { sessionId, userId });

      return this.mapSessionToResponse(updatedSession);
    } catch (error) {
      logger.error('Error starting quiz session', { sessionId, userId, error });
      throw error;
    }
  }

  /**
   * Pause a quiz session
   */
  async pauseSession(sessionId: string, userId: string): Promise<QuizSessionResponse> {
    try {
      const session = await this.getSessionWithValidation(sessionId, userId);

      if (session.status === QuizSessionStatus.PAUSED) {
        return this.mapSessionToResponse(session);
      }

      if (session.status !== QuizSessionStatus.IN_PROGRESS) {
        throw new HttpError(409, `Cannot pause session in status: ${session.status}`, 'INVALID_SESSION_STATE');
      }

      if (!session.allowPause) {
        throw new HttpError(403, 'Pausing is not allowed for this quiz', 'PAUSE_NOT_ALLOWED');
      }

      const updatedSession = await prisma.quizSession.update({
        where: { id: sessionId },
        data: {
          status: QuizSessionStatus.PAUSED,
          pausedAt: new Date(),
        },
      });

      logger.info('Quiz session paused', { sessionId, userId });

      return this.mapSessionToResponse(updatedSession);
    } catch (error) {
      logger.error('Error pausing quiz session', { sessionId, userId, error });
      throw error;
    }
  }

  /**
   * Resume a quiz session
   */
  async resumeSession(sessionId: string, userId: string): Promise<QuizSessionResponse> {
    try {
      const session = await this.getSessionWithValidation(sessionId, userId);

      // Idempotent: answering a paused question auto-resumes, so a later resume may find it running already
      if (session.status === QuizSessionStatus.IN_PROGRESS) {
        return this.mapSessionToResponse(session);
      }

      if (session.status !== QuizSessionStatus.PAUSED) {
        throw new HttpError(409, `Cannot resume session in status: ${session.status}`, 'INVALID_SESSION_STATE');
      }

      // Calculate additional paused time
      const pausedTime = session.pausedAt 
        ? Math.floor((new Date().getTime() - session.pausedAt.getTime()) / 1000)
        : 0;

      const updatedSession = await prisma.quizSession.update({
        where: { id: sessionId },
        data: {
          status: QuizSessionStatus.IN_PROGRESS,
          pausedAt: null,
          totalTimeTaken: session.totalTimeTaken + pausedTime,
        },
      });

      logger.info('Quiz session resumed', { sessionId, userId, pausedTime });

      return this.mapSessionToResponse(updatedSession);
    } catch (error) {
      logger.error('Error resuming quiz session', { sessionId, userId, error });
      throw error;
    }
  }

  /**
   * Get current question for a session
   */
  async getCurrentQuestion(sessionId: string, userId: string): Promise<QuizQuestion | null> {
    try {
      const session = await this.getSessionWithValidation(sessionId, userId);

      if (session.currentQuestionIndex >= session.questionIds.length) {
        return null; // Quiz completed
      }

      const questionId = session.questionIds[session.currentQuestionIndex];
      const question = await prisma.question.findUnique({
        where: { id: questionId },
        include: {
          categories: {
            include: {
              category: true,
            },
          },
        },
      });

      if (!question) {
        throw new HttpError(404, `Question not found: ${questionId}`, 'QUESTION_NOT_FOUND');
      }

      return this.mapQuestionToQuizQuestion(question);
    } catch (error) {
      logger.error('Error getting current question', { sessionId, userId, error });
      throw error;
    }
  }

  /**
   * Submit an answer for the current question
   */
  async submitAnswer(request: SubmitAnswerRequest, userId: string): Promise<SubmitAnswerResponse> {
    const { sessionId, questionId, userAnswer, timeTaken, hintsUsed = 0, skipped = false } = request;
    let session: any = null; // Declare outside try block for access in catch block
    
    try {
      session = await this.getSessionWithValidation(sessionId, userId);

      // Handle PAUSED sessions - auto-resume to prevent race conditions
      if (session.status === QuizSessionStatus.PAUSED) {
        // Calculate paused duration for logging
        const pausedDuration = session.pausedAt 
          ? Math.floor((new Date().getTime() - session.pausedAt.getTime()) / 1000)
          : 0;

        logger.info('Auto-resuming PAUSED session on answer submission', { 
          sessionId, 
          userId, 
          pausedAt: session.pausedAt, 
          pausedDurationSeconds: pausedDuration 
        });
        
        // Auto-resume the session and add paused time to total time
        session = await prisma.quizSession.update({
          where: { id: sessionId },
          data: {
            status: QuizSessionStatus.IN_PROGRESS,
            pausedAt: null,
            totalTimeTaken: session.totalTimeTaken + pausedDuration,
          },
        });
      }

      if (session.status !== QuizSessionStatus.IN_PROGRESS) {
        throw new HttpError(409, `Cannot submit answer for session in status: ${session.status}`, 'INVALID_SESSION_STATE');
      }

      // Validate session state and question access
      if (!session.questionIds || !Array.isArray(session.questionIds)) {
        logger.error('Invalid session questionIds', { 
          sessionId, 
          questionIds: session.questionIds,
          currentQuestionIndex: session.currentQuestionIndex 
        });
        throw new Error('Session has invalid question list. Please restart the quiz.');
      }

      if (session.currentQuestionIndex < 0 || session.currentQuestionIndex >= session.questionIds.length) {
        logger.error('Invalid currentQuestionIndex', { 
          sessionId, 
          currentQuestionIndex: session.currentQuestionIndex,
          questionIdsLength: session.questionIds.length,
          totalQuestions: session.totalQuestions
        });
        throw new Error('Session question index is out of bounds. Please restart the quiz.');
      }

      // Validate question is current
      const currentQuestionId = session.questionIds[session.currentQuestionIndex];
      if (!currentQuestionId) {
        logger.error('Missing currentQuestionId', { 
          sessionId, 
          currentQuestionIndex: session.currentQuestionIndex,
          questionIds: session.questionIds
        });
        throw new Error('Unable to retrieve current question. Please restart the quiz.');
      }

      if (currentQuestionId !== questionId) {
        logger.error('Question mismatch', { 
          sessionId, 
          requestedQuestionId: questionId,
          currentQuestionId,
          currentQuestionIndex: session.currentQuestionIndex
        });
        throw new HttpError(409, 'Question is not the current question for this session', 'STALE_QUESTION');
      }

      // Get question details
      const question = await prisma.question.findUnique({
        where: { id: questionId },
        include: {
          categories: {
            include: {
              category: true,
            },
          },
        },
      });

      if (!question) {
        throw new HttpError(404, `Question not found: ${questionId}`, 'QUESTION_NOT_FOUND');
      }

      // Calculate correctness
      const isCorrect = !skipped && this.isAnswerCorrect(userAnswer, question.correctAnswer, question.options);

      logger.info('Answer validation debug', {
        sessionId,
        questionId,
        questionPoints: question.points,
        userAnswer,
        userAnswerType: typeof userAnswer,
        userAnswerStringified: JSON.stringify(userAnswer),
        correctAnswer: question.correctAnswer,
        correctAnswerType: typeof question.correctAnswer,
        correctAnswerStringified: JSON.stringify(question.correctAnswer),
        isCorrect,
        skipped,
        timeTaken,
        hintsUsed,
        questionText: question.questionText?.substring(0, 50) + '...'
      });

      // Calculate score
      const scoring = this.calculateScore({
        question,
        isCorrect,
        timeTaken,
        hintsUsed,
        currentStreak: await this.getCurrentStreak(sessionId),
      });

      logger.info('Score calculation result', {
        sessionId,
        questionId,
        scoring,
        isCorrect
      });

      // Save the answer and advance the session atomically. A half-applied write
      // (answer stored, index not advanced) would make every retry hit the
      // [sessionId, questionIndex] unique constraint.
      const [, updatedSession] = await prisma.$transaction([
        prisma.quizAnswer.create({
          data: {
            sessionId,
            questionId,
            questionIndex: session.currentQuestionIndex,
            // Skipped answers have no value; the required Json column rejects null on MongoDB
            userAnswer: userAnswer ?? '',
            isCorrect,
            pointsEarned: scoring.totalPoints,
            timeTaken,
            basePoints: scoring.basePoints,
            timeBonus: scoring.timeBonus,
            streakBonus: scoring.streakBonus,
            difficultyBonus: scoring.difficultyBonus,
            hintsUsed,
            skipped,
          },
        }),
        prisma.quizSession.update({
          where: { id: sessionId },
          data: {
            currentQuestionIndex: session.currentQuestionIndex + 1,
            questionsAnswered: session.questionsAnswered + 1,
            correctAnswers: isCorrect ? session.correctAnswers + 1 : session.correctAnswers,
            totalScore: session.totalScore + scoring.totalPoints,
            totalTimeTaken: session.totalTimeTaken + timeTaken,
          },
        }),
      ]);

      // Check if quiz is complete
      let nextQuestion: QuizQuestion | null = null;
      if (updatedSession.currentQuestionIndex < updatedSession.questionIds.length) {
        const nextQuestionId = updatedSession.questionIds[updatedSession.currentQuestionIndex];
        const nextQ = await prisma.question.findUnique({
          where: { id: nextQuestionId },
          include: {
            categories: {
              include: {
                category: true,
              },
            },
          },
        });
        if (nextQ) {
          nextQuestion = this.mapQuestionToQuizQuestion(nextQ);
        }
      } else {
        // Quiz completed - generate results
        await this.completeQuiz(sessionId);
      }

      const response: SubmitAnswerResponse = {
        isCorrect,
        pointsEarned: scoring.totalPoints,
        explanation: session.showExplanations ? (question.explanation ?? undefined) : undefined,
        correctAnswer: session.showExplanations ? question.correctAnswer : undefined,
        scoring: {
          basePoints: scoring.basePoints,
          timeBonus: scoring.timeBonus,
          streakBonus: scoring.streakBonus,
          difficultyBonus: scoring.difficultyBonus,
        },
        nextQuestion: nextQuestion ?? undefined,
        sessionProgress: {
          currentQuestionIndex: updatedSession.currentQuestionIndex,
          questionsAnswered: updatedSession.questionsAnswered,
          totalQuestions: updatedSession.totalQuestions,
          totalScore: updatedSession.totalScore,
          progressPercentage: Math.round((updatedSession.questionsAnswered / updatedSession.totalQuestions) * 100),
        },
      };

      logger.info('Answer submitted', { 
        sessionId, 
        questionId, 
        isCorrect, 
        pointsEarned: scoring.totalPoints 
      });

      return response;
    } catch (error) {
      logger.error('Error submitting answer', { 
        request, 
        userId, 
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  /**
   * Get session by ID with user validation
   */
  async getSession(sessionId: string, userId: string): Promise<QuizSessionResponse> {
    try {
      const session = await this.getSessionWithValidation(sessionId, userId);
      return this.mapSessionToResponse(session);
    } catch (error) {
      logger.error('Error getting session', { sessionId, userId, error });
      throw error;
    }
  }

  /**
   * Get user's quiz sessions with pagination
   */
  async getUserSessions(
    userId: string, 
    options: { page?: number; limit?: number; status?: QuizSessionStatus[] } = {}
  ): Promise<{ sessions: QuizSessionSummary[]; total: number; page: number; limit: number }> {
    try {
      const { page = 1, limit = 20, status } = options;
      const offset = (page - 1) * limit;

      const where: any = { userId };
      if (status && status.length > 0) {
        where.status = { in: status };
      }

      const [sessions, total] = await Promise.all([
        prisma.quizSession.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: offset,
          take: limit,
        }),
        prisma.quizSession.count({ where }),
      ]);

      return {
        sessions: sessions.map(this.mapSessionToSummary),
        total,
        page,
        limit,
      };
    } catch (error) {
      logger.error('Error getting user sessions', { userId, options, error });
      throw error;
    }
  }

  /**
   * Clean up expired sessions
   */
  async cleanupExpiredSessions(): Promise<number> {
    try {
      const now = new Date();
      
      const expiredSessions = await prisma.quizSession.updateMany({
        where: {
          expiresAt: { lt: now },
          status: { in: [QuizSessionStatus.CREATED, QuizSessionStatus.IN_PROGRESS, QuizSessionStatus.PAUSED] },
        },
        data: {
          status: QuizSessionStatus.EXPIRED,
        },
      });

      logger.info(`Cleaned up ${expiredSessions.count} expired sessions`);
      return expiredSessions.count;
    } catch (error) {
      logger.error('Error cleaning up expired sessions', { error });
      throw error;
    }
  }

  // Private helper methods
  
  private async getSessionWithValidation(sessionId: string, userId: string): Promise<QuizSession> {
    if (!/^[a-f0-9]{24}$/i.test(sessionId)) {
      throw new HttpError(404, 'Quiz session not found', 'SESSION_NOT_FOUND');
    }

    const session = await prisma.quizSession.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new HttpError(404, 'Quiz session not found', 'SESSION_NOT_FOUND');
    }

    if (session.userId !== userId) {
      throw new HttpError(403, 'Access denied to quiz session', 'FORBIDDEN');
    }

    if (session.expiresAt && session.expiresAt < new Date()) {
      throw new HttpError(410, 'Quiz session has expired', 'SESSION_EXPIRED');
    }

    return session;
  }

  private async validateUserAndSessionLimits(userId: string): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new HttpError(404, 'User not found', 'USER_NOT_FOUND');
    }

    // Clean up abandoned sessions (older than 2 hours for IN_PROGRESS/PAUSED, or 1 hour for CREATED)
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const cleanedUp = await prisma.quizSession.updateMany({
      where: {
        userId,
        OR: [
          {
            status: { in: [QuizSessionStatus.IN_PROGRESS, QuizSessionStatus.PAUSED] },
            updatedAt: { lt: twoHoursAgo },
          },
          {
            status: QuizSessionStatus.CREATED,
            createdAt: { lt: oneHourAgo },
          }
        ],
      },
      data: {
        status: QuizSessionStatus.ABANDONED,
      },
    });

    if (cleanedUp.count > 0) {
      logger.info('Cleaned up abandoned quiz sessions', { userId, count: cleanedUp.count });
    }

    // Check concurrent session limit (after cleanup)
    const activeSessions = await prisma.quizSession.count({
      where: {
        userId,
        status: { in: [QuizSessionStatus.CREATED, QuizSessionStatus.IN_PROGRESS, QuizSessionStatus.PAUSED] },
      },
    });

    if (activeSessions >= MAX_CONCURRENT_SESSIONS) {
      throw new HttpError(429, `Maximum concurrent sessions (${MAX_CONCURRENT_SESSIONS}) reached`, 'TOO_MANY_SESSIONS');
    }
  }

  private validateQuizConfiguration(config: QuizConfiguration): void {
    if (config.totalQuestions < 1 || config.totalQuestions > 100) {
      throw new HttpError(400, 'Total questions must be between 1 and 100', 'INVALID_CONFIG');
    }

    if (config.categoryIds.length === 0) {
      throw new HttpError(400, 'At least one category must be selected', 'INVALID_CONFIG');
    }

    if (!config.categoryIds.every((id) => typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id))) {
      throw new HttpError(400, 'Invalid category selected', 'INVALID_CONFIG');
    }

    if (config.difficultyLevels.length === 0) {
      throw new HttpError(400, 'At least one difficulty level must be selected', 'INVALID_CONFIG');
    }

    if (config.questionTypes.length === 0) {
      throw new HttpError(400, 'At least one question type must be selected', 'INVALID_CONFIG');
    }

    if (!config.questionTypes.every((t) => ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'TEXT_INPUT'].includes(t as string))) {
      throw new HttpError(400, 'Invalid question type', 'INVALID_CONFIG');
    }

    if (!config.difficultyLevels.every((d) => [1, 2, 3].includes(d as number))) {
      throw new HttpError(400, 'Invalid difficulty level', 'INVALID_CONFIG');
    }

    if (config.timePerQuestion && (config.timePerQuestion < 5 || config.timePerQuestion > 300)) {
      throw new HttpError(400, 'Time per question must be between 5 and 300 seconds', 'INVALID_CONFIG');
    }

    if (config.totalTimeLimit && (config.totalTimeLimit < 60 || config.totalTimeLimit > 7200)) {
      throw new HttpError(400, 'Total time limit must be between 1 minute and 2 hours', 'INVALID_CONFIG');
    }
  }

  private async selectQuestionsForQuiz(criteria: QuestionSelectionCriteria): Promise<QuestionPool> {
    const { categoryIds, difficultyLevels, questionTypes, count, excludeRecentIds = [] } = criteria;

    // Build where clause
    const where: any = {
      isActive: true,
      isPublished: true,
      difficultyLevel: { in: difficultyLevels },
      questionType: { in: questionTypes },
      categories: {
        some: {
          categoryId: { in: categoryIds },
        },
      },
    };

    if (excludeRecentIds.length > 0) {
      where.id = { notIn: excludeRecentIds };
    }

    // Get questions
    const questions = await prisma.question.findMany({
      where,
      include: {
        categories: {
          include: {
            category: true,
          },
        },
      },
      take: count * 2, // Get more than needed for better randomization
    });

    // Shuffle and select the required count
    const shuffledQuestions = this.shuffleArray(questions).slice(0, count);

    // Calculate metadata
    const difficultyDistribution: Record<number, number> = {};
    const typeDistribution: Record<QuestionType, number> = {
      MULTIPLE_CHOICE: 0,
      TRUE_FALSE: 0,
      TEXT_INPUT: 0
    };
    let totalEstimatedTime = 0;
    let totalDifficulty = 0;

    shuffledQuestions.forEach(q => {
      difficultyDistribution[q.difficultyLevel] = (difficultyDistribution[q.difficultyLevel] || 0) + 1;
      typeDistribution[q.questionType] = (typeDistribution[q.questionType] || 0) + 1;
      totalEstimatedTime += q.estimatedTime || 30;
      totalDifficulty += q.difficultyLevel;
    });

    return {
      questions: shuffledQuestions.map(this.mapQuestionToQuizQuestion),
      totalAvailable: questions.length,
      selectionMeta: {
        categoriesUsed: categoryIds,
        difficultyDistribution,
        typeDistribution,
        averageDifficulty: totalDifficulty / shuffledQuestions.length,
        estimatedTotalTime: totalEstimatedTime,
      },
    };
  }

  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  private isAnswerCorrect(userAnswer: any, correctAnswer: any, options?: any): boolean {
    return isAnswerCorrect(correctAnswer, userAnswer, options);
  }

  private calculateScore(params: {
    question: Question;
    isCorrect: boolean;
    timeTaken: number;
    hintsUsed: number;
    currentStreak: number;
  }): ScoreCalculation {
    const { question, isCorrect, timeTaken, hintsUsed, currentStreak } = params;

    logger.info('CalculateScore input', {
      questionId: question.id,
      questionPoints: question.points,
      isCorrect,
      timeTaken,
      hintsUsed,
      currentStreak,
      scoringConfig: this.scoringConfig
    });

    if (!isCorrect) {
      return {
        basePoints: 0,
        timeBonus: 0,
        streakBonus: 0,
        difficultyBonus: 0,
        penalty: this.scoringConfig.penaltyForWrongAnswer,
        totalPoints: Math.max(0, -this.scoringConfig.penaltyForWrongAnswer),
      };
    }

    const basePoints = Math.floor(question.points * this.scoringConfig.basePointsMultiplier);
    
    logger.info('BasePoints calculation', {
      questionPoints: question.points,
      basePointsMultiplier: this.scoringConfig.basePointsMultiplier,
      basePoints
    });

    // Time bonus: More points for answering quickly relative to estimated time
    let timeBonus = 0;
    if (this.scoringConfig.timeBonusEnabled && question.estimatedTime) {
      const timeRatio = timeTaken / question.estimatedTime;
      if (timeRatio < 0.5) {
        timeBonus = Math.floor(basePoints * this.scoringConfig.timeBonusMultiplier);
      } else if (timeRatio < 0.8) {
        timeBonus = Math.floor(basePoints * this.scoringConfig.timeBonusMultiplier * 0.5);
      }
    }

    // Streak bonus
    let streakBonus = 0;
    if (this.scoringConfig.streakBonusEnabled && currentStreak >= 3) {
      streakBonus = Math.floor(basePoints * this.scoringConfig.streakBonusMultiplier * Math.min(currentStreak / 3, 3));
    }

    // Difficulty bonus
    let difficultyBonus = 0;
    if (this.scoringConfig.difficultyBonusEnabled && question.difficultyLevel > 2) {
      difficultyBonus = Math.floor(basePoints * this.scoringConfig.difficultyBonusMultiplier * (question.difficultyLevel - 1));
    }

    // Penalty for using hints
    const hintPenalty = Math.floor(basePoints * 0.1 * hintsUsed);

    const totalPoints = Math.max(0, basePoints + timeBonus + streakBonus + difficultyBonus - hintPenalty);

    return {
      basePoints,
      timeBonus,
      streakBonus,
      difficultyBonus,
      penalty: hintPenalty,
      totalPoints,
    };
  }

  private async getCurrentStreak(sessionId: string): Promise<number> {
    const answers = await prisma.quizAnswer.findMany({
      where: { sessionId },
      orderBy: { questionIndex: 'desc' },
      take: 10, // Check last 10 answers for streak
    });

    let streak = 0;
    for (const answer of answers) {
      if (answer.isCorrect && !answer.skipped) {
        streak++;
      } else {
        break;
      }
    }

    return streak;
  }

  private async completeQuiz(sessionId: string): Promise<void> {
    await prisma.quizSession.update({
      where: { id: sessionId },
      data: {
        status: QuizSessionStatus.COMPLETED,
        completedAt: new Date(),
      },
    });

    // Generate detailed results
    // This will be implemented in a separate method
    await this.generateQuizResults(sessionId);
  }

  private async generateQuizResults(sessionId: string): Promise<void> {
    try {
      await this.quizResultsService.generateQuizResults(sessionId);
      logger.info('Quiz results generated successfully', { sessionId });
    } catch (error) {
      logger.error('Failed to generate quiz results', { sessionId, error });
      throw error;
    }
  }

  private async incrementUserStatistic(userId: string, field: string, value: number): Promise<void> {
    await prisma.userStatistics.upsert({
      where: { userId },
      create: {
        userId,
        strongestCategories: [],
        weakestCategories: [],
        categoryProgress: {},
        [field]: value,
      },
      update: {
        [field]: {
          increment: value,
        },
      },
    });
  }

  private mapSessionToResponse(session: QuizSession): QuizSessionResponse {
    return {
      id: session.id,
      userId: session.userId,
      title: session.title ?? undefined,
      description: session.description ?? undefined,
      totalQuestions: session.totalQuestions,
      timePerQuestion: session.timePerQuestion ?? undefined,
      totalTimeLimit: session.totalTimeLimit ?? undefined,
      categoryIds: session.categoryIds,
      difficultyLevels: session.difficultyLevels,
      questionTypes: session.questionTypes,
      shuffleQuestions: session.shuffleQuestions,
      allowPause: session.allowPause,
      showExplanations: session.showExplanations,
      status: session.status,
      currentQuestionIndex: session.currentQuestionIndex,
      questionsAnswered: session.questionsAnswered,
      correctAnswers: session.correctAnswers,
      totalScore: session.totalScore,
      startedAt: session.startedAt ?? undefined,
      pausedAt: session.pausedAt ?? undefined,
      completedAt: session.completedAt ?? undefined,
      expiresAt: session.expiresAt ?? undefined,
      totalTimeTaken: session.totalTimeTaken,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  }

  private mapSessionToSummary(session: QuizSession): QuizSessionSummary {
    return {
      id: session.id,
      title: session.title ?? undefined,
      status: session.status,
      questionsAnswered: session.questionsAnswered,
      totalQuestions: session.totalQuestions,
      correctAnswers: session.correctAnswers,
      totalScore: session.totalScore,
      progressPercentage: Math.round((session.questionsAnswered / session.totalQuestions) * 100),
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  }

  private mapQuestionToQuizQuestion(question: any): QuizQuestion {
    return {
      id: question.id,
      questionText: question.questionText,
      questionType: question.questionType,
      options: question.options,
      explanation: question.explanation,
      hints: question.hints,
      difficultyLevel: question.difficultyLevel,
      estimatedTime: question.estimatedTime || 30,
      points: question.points,
      categories: question.categories.map((qc: any) => ({
        id: qc.category.id,
        name: qc.category.name,
        slug: qc.category.slug,
      })),
    };
  }
}
