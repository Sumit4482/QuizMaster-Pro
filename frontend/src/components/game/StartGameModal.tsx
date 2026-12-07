'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '@/hooks/useGame';
import { useGameStore } from '@/stores/gameStore';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Modal, Segmented, CheckChip, SwitchRow, SPINNER_ON_VOLT } from './stage';
import { SparklesIcon, BookOpenIcon, PlayIcon } from '@heroicons/react/24/outline';
import { GameConfig, StartGameForm } from '@/types/game';
import { QuestionType } from '@/types/question';
import { getTokens } from '@/utils/api';
import toast from 'react-hot-toast';

interface StartGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  playerCount: number;
}

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
  questionCount?: number;
}

const DIFFICULTY_LEVELS = [
  { value: 1, label: 'Easy', description: 'Basic questions' },
  { value: 2, label: 'Medium', description: 'Standard difficulty' },
  { value: 3, label: 'Hard', description: 'Challenging questions' },
  { value: 4, label: 'Expert', description: 'Very difficult' }
];

const QUESTION_TYPES = [
  { value: 'MULTIPLE_CHOICE' as QuestionType, label: 'Multiple Choice', description: 'Choose from 4 options' },
  { value: 'TRUE_FALSE' as QuestionType, label: 'True/False', description: 'True or false questions' },
  { value: 'TEXT_INPUT' as QuestionType, label: 'Text Input', description: 'Type your answer' }
];

const TIME_OPTIONS = [
  { value: 10, label: '10 seconds' },
  { value: 15, label: '15 seconds' },
  { value: 20, label: '20 seconds' },
  { value: 30, label: '30 seconds' },
  { value: 45, label: '45 seconds' },
  { value: 60, label: '1 minute' },
  { value: 90, label: '1.5 minutes' },
  { value: 120, label: '2 minutes' }
];

export function StartGameModal({ isOpen, onClose, roomId, playerCount }: StartGameModalProps) {
  const { startGame, isLoading } = useGame();
  const gameError = useGameStore(state => state.error);
  
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [useAI, setUseAI] = useState(false); // Toggle for AI vs Library questions
  const [aiGenerating, setAiGenerating] = useState(false); // Loading state for AI generation
  const [aiTopic, setAiTopic] = useState(''); // Custom topic for AI questions
  
  const [formData, setFormData] = useState<StartGameForm>({
    totalQuestions: 5, // Reduced from 10 to 5 for better success rate
    categories: [],
    difficultyLevels: [1, 2, 3], // Include all difficulty levels
    questionTypes: ['MULTIPLE_CHOICE', 'TRUE_FALSE'], // Include more question types
    timePerQuestion: 30,
    allowHints: false,
    showExplanations: true,
    timeBonusEnabled: true,
    streakBonusEnabled: true
  });

  // Debug useAI state changes (placed after formData declaration)
  useEffect(() => {
    console.log('🔄 useAI state changed:', useAI);
    console.log('🔄 Current form categories:', formData.categories.length);
    console.log('🔄 Available categories:', categories.length);
    console.log('🔄 Loading categories:', loadingCategories);
  }, [useAI, formData.categories, categories.length, loadingCategories]);

  // Load categories
  useEffect(() => {
    const loadCategories = async () => {
      setLoadingCategories(true);
      try {
        const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
        const { accessToken } = getTokens();
        // Try public endpoint first (no auth required)
        let response = await fetch(`${API_BASE}/api/categories/public`, {
          headers: {
            'Content-Type': 'application/json',
          }
        });
        
        // Fallback to authenticated endpoint if public fails
        if (!response.ok) {
          console.log('📂 Public categories failed, trying authenticated endpoint...');
          response = await fetch(`${API_BASE}/api/categories`, {
            headers: {
              'Authorization': `Bearer ${accessToken || ''}`,
              'Content-Type': 'application/json',
            }
          });
        }
        
        if (response.ok) {
          const apiResponse = await response.json();
          console.log('📂 Categories API Response:', apiResponse);
          
          const data = apiResponse.success ? apiResponse.data : apiResponse;
          console.log('📂 Categories Data:', data);
          setCategories(data || []);
          
          // Auto-select ALL categories if none selected (ensures enough questions)
          if (data && data.length > 0) {
            const categoryIds = data.map((cat: CategoryOption) => cat.id);
            console.log('📂 Available category IDs:', categoryIds);
            
            setFormData(prev => {
              const shouldAutoSelect = prev.categories.length === 0;
              console.log('📂 Should auto-select categories?', shouldAutoSelect);
              console.log('📂 Current categories:', prev.categories);
              
              if (shouldAutoSelect) {
                console.log('📂 Auto-selecting ALL categories:', categoryIds);
                return {
                  ...prev,
                  categories: categoryIds
                };
              }
              return prev;
            });
          } else {
            console.warn('📂 No categories received from API');
          }
        } else {
          console.error('Categories API response not OK:', response.status, response.statusText);
        }
      } catch (error) {
        console.error('Failed to load categories:', error);
        toast.error('Failed to load categories');
      } finally {
        setLoadingCategories(false);
      }
    };

    if (isOpen) {
      loadCategories();
    }
  }, [isOpen]); // Removed formData.categories.length dependency to prevent loops

  // AI Question Generation Function
  const generateAIQuestions = async (topic: string, difficulty: number, count: number) => {
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const { accessToken } = getTokens();
      const response = await fetch(`${API_BASE}/api/ai/generate/questions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          topic: topic || 'General Knowledge',
          difficulty: difficulty,
          count: count,
          questionType: 'MULTIPLE_CHOICE'
        })
      });

      if (!response.ok) {
        throw new Error(`AI service error: ${response.status}`);
      }

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || 'Failed to generate questions');
      }

      // AI API returns questions in data.data.questions
      const questions = data.data?.questions || data.questions || [];
      return questions;
    } catch (error) {
      console.error('AI generation error:', error);
      throw new Error('Failed to generate AI questions. Please try library questions instead.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Basic validation
    if (formData.totalQuestions < 1 || formData.totalQuestions > 20) {
      toast.error('Number of questions must be between 1 and 20');
      return;
    }
    
    if (playerCount < 2) {
      toast.error('At least 2 players are required to start a game');
      return;
    }

    console.log('🎯 VALIDATION CHECK:');
    console.log('🎯 useAI:', useAI);
    console.log('🎯 formData.categories.length:', formData.categories.length);
    console.log('🎯 formData.categories:', formData.categories);
    console.log('🎯 aiTopic:', aiTopic);
    console.log('🎯 Available categories count:', categories.length);
    
    // Library questions validation (only when NOT using AI)
    if (!useAI) {
      console.log('📚 Running Library Questions Validation...');
      console.log('📚 Categories available:', categories.map(c => `${c.id}: ${c.name}`));
      
      if (formData.categories.length === 0) {
        console.log('❌ Category validation failed - No categories selected');
        console.log('❌ Available categories:', categories.length);
        
        // EMERGENCY FIX: Auto-select all categories if none are selected
        if (categories.length > 0) {
          console.log('🚑 EMERGENCY: Auto-selecting all categories before game start');
          const allCategoryIds = categories.map(cat => cat.id);
          
          setFormData(prev => ({
            ...prev,
            categories: allCategoryIds
          }));
          
          toast.success(`Auto-selected all ${categories.length} categories`);
          
          // Retry game start after a brief delay to let state update
          setTimeout(() => {
            console.log('🚑 Retrying game start with categories:', allCategoryIds);
            handleSubmit(e);
          }, 500);
          return;
        } else {
          toast.error('No categories available. Please check your connection.');
          return;
        }
      }
      
      if (formData.difficultyLevels.length === 0) {
        console.log('❌ Difficulty validation failed');
        toast.error('Please select at least one difficulty level');
        return;
      }
      
      if (formData.questionTypes.length === 0) {
        console.log('❌ Question type validation failed');
        toast.error('Please select at least one question type');
        return;
      }
    } else {
      console.log('🤖 SKIPPING Library Validation - AI Mode Active');
      
      // AI-specific validation
      if (!aiTopic || aiTopic.trim().length === 0) {
        console.log('❌ AI Topic validation failed');
        toast.error('Please enter a topic for AI questions');
        return;
      }
    }

    try {
      let gameConfig: Partial<GameConfig>;

      if (useAI) {
        console.log('🤖 Starting AI Question Generation Flow');
        console.log('AI Topic:', aiTopic);
        console.log('Difficulty Levels:', formData.difficultyLevels);
        console.log('Question Count:', formData.totalQuestions);
        
        // AI Question Generation Flow - Enhanced loading states
        setAiGenerating(true);
        toast.loading('🤖 Generating AI questions... This may take a moment.', { 
          id: 'ai-generation',
          duration: 0 // Don't auto-dismiss
        });
        
        try {
          // Generate questions with AI
          const averageDifficulty = Math.round(
            formData.difficultyLevels.reduce((sum, level) => sum + level, 0) / formData.difficultyLevels.length
          );
          
          console.log('Calculated Average Difficulty:', averageDifficulty);
          
          const aiQuestions = await generateAIQuestions(
            aiTopic, 
            averageDifficulty, 
            formData.totalQuestions
          );
          
          if (!aiQuestions || aiQuestions.length === 0) {
            throw new Error('No AI questions were generated. Please try again or use library questions.');
          }
          
          toast.success(`✅ Generated ${aiQuestions.length} AI questions successfully!`, { 
            id: 'ai-generation',
            duration: 3000
          });
          
          console.log('📝 AI questions generated successfully:', aiQuestions.length);

          gameConfig = {
            totalQuestions: formData.totalQuestions,
            categories: [], // Empty for AI questions
            difficultyLevels: formData.difficultyLevels,
            questionTypes: formData.questionTypes,
            timePerQuestion: formData.timePerQuestion,
            shuffleQuestions: true,
            shuffleAnswers: true,
            showExplanations: formData.showExplanations,
            allowHints: formData.allowHints,
            pointsPerQuestion: 100,
            timeBonusEnabled: formData.timeBonusEnabled,
            streakBonusEnabled: formData.streakBonusEnabled,
            useAI: true,
            aiTopic: aiTopic,
            aiQuestions: aiQuestions // Pass generated questions
          };
          
        } catch (aiError) {
          console.error('AI generation failed, attempting fallback to library questions:', aiError);
          toast.dismiss('ai-generation');
          
          // Show fallback notification
          toast.loading('🤖➡️📚 AI generation failed. Switching to library questions...', { 
            id: 'ai-fallback',
            duration: 3000 
          });
          
          // Auto-fallback to library questions if AI fails
          if (categories.length > 0) {
            const allCategoryIds = categories.map(cat => cat.id);
            gameConfig = {
              totalQuestions: formData.totalQuestions,
              categories: allCategoryIds,
              difficultyLevels: formData.difficultyLevels,
              questionTypes: formData.questionTypes,
              timePerQuestion: formData.timePerQuestion,
              shuffleQuestions: true,
              shuffleAnswers: true,
              showExplanations: formData.showExplanations,
              allowHints: formData.allowHints,
              pointsPerQuestion: 100,
              timeBonusEnabled: formData.timeBonusEnabled,
              streakBonusEnabled: formData.streakBonusEnabled,
              useAI: false
            };
            
            toast.success('📚 Switched to library questions automatically!', { 
              id: 'ai-fallback' 
            });
          } else {
            throw new Error('AI generation failed and no library questions are available. Please try again later.');
          }
        }
      } else {
        console.log('📚 Starting Library Question Flow');
        console.log('Selected Categories:', formData.categories);
        console.log('Difficulty Levels:', formData.difficultyLevels);
        console.log('Question Types:', formData.questionTypes);
        
        // Library Questions Flow
        gameConfig = {
          totalQuestions: formData.totalQuestions,
          categories: formData.categories,
          difficultyLevels: formData.difficultyLevels,
          questionTypes: formData.questionTypes,
          timePerQuestion: formData.timePerQuestion,
          shuffleQuestions: true,
          shuffleAnswers: true,
          showExplanations: formData.showExplanations,
          allowHints: formData.allowHints,
          pointsPerQuestion: 100,
          timeBonusEnabled: formData.timeBonusEnabled,
          streakBonusEnabled: formData.streakBonusEnabled,
          useAI: false
        };
      }

      console.log('🎮 Final Game Config:', gameConfig);
      console.log('🎮 Use AI:', gameConfig.useAI);
      console.log('🎮 Room ID:', roomId);

      await startGame(gameConfig, roomId);
      
      onClose();
      
    } catch (error) {
      console.error('Failed to start game:', error);
      toast.dismiss('game-starting');
      toast.error(error instanceof Error ? error.message : 'Failed to start game');
    } finally {
      setAiGenerating(false);
      toast.dismiss('ai-generation');
      toast.dismiss('ai-fallback');
    }
  };

  const handleCategoryToggle = (categoryId: string) => {
    setFormData(prev => ({
      ...prev,
      categories: prev.categories.includes(categoryId)
        ? prev.categories.filter(id => id !== categoryId)
        : [...prev.categories, categoryId]
    }));
  };

  const handleDifficultyToggle = (level: number) => {
    setFormData(prev => ({
      ...prev,
      difficultyLevels: prev.difficultyLevels.includes(level)
        ? prev.difficultyLevels.filter(l => l !== level)
        : [...prev.difficultyLevels, level]
    }));
  };

  const handleQuestionTypeToggle = (type: QuestionType) => {
    setFormData(prev => ({
      ...prev,
      questionTypes: prev.questionTypes.includes(type)
        ? prev.questionTypes.filter(t => t !== type)
        : [...prev.questionTypes, type]
    }));
  };

  const handleSelectAllCategories = () => {
    setFormData(prev => ({
      ...prev,
      categories: categories.map(cat => cat.id)
    }));
  };

  const handleDeselectAllCategories = () => {
    setFormData(prev => ({
      ...prev,
      categories: []
    }));
  };

  const handleSourceChange = (newUseAI: boolean) => {
    if (newUseAI === useAI) return;
    setUseAI(newUseAI);

    if (!newUseAI && categories.length > 0 && formData.categories.length === 0) {
      setFormData(prev => ({ ...prev, categories: categories.map(cat => cat.id) }));
    }
  };

  const busy = isLoading || aiGenerating;
  const submitDisabled =
    busy ||
    (useAI
      ? !aiTopic || aiTopic.trim().length === 0
      : formData.categories.length === 0 || formData.difficultyLevels.length === 0 || formData.questionTypes.length === 0);

  const sectionTitle = (n: string, children: React.ReactNode) => (
    <h3 className="mb-3 flex items-center gap-3">
      <span className="num text-xs font-semibold text-volt-400">{n}</span>
      <span className="font-display text-lg font-bold text-ink-50">{children}</span>
    </h3>
  );

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      locked={busy}
      size="xl"
      eyebrow="Host controls"
      title="Set up the quiz"
      subtitle={`${playerCount} players are ready to go`}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          {gameError && (
            <p role="alert" className="mr-auto text-sm text-error-400">
              {gameError}
            </p>
          )}
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="start-game-form"
            size="lg"
            disabled={submitDisabled}
            className="min-w-[14rem] font-display font-extrabold"
            leftIcon={busy ? undefined : useAI ? <SparklesIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5" />}
          >
            {aiGenerating ? (
              <span className="flex items-center gap-2">
                <LoadingSpinner size="sm" className={SPINNER_ON_VOLT} /> Writing questions…
              </span>
            ) : isLoading ? (
              <span className="flex items-center gap-2">
                <LoadingSpinner size="sm" className={SPINNER_ON_VOLT} /> Starting…
              </span>
            ) : useAI ? (
              'Generate & start'
            ) : (
              'Start game'
            )}
          </Button>
        </div>
      }
    >
      <form id="start-game-form" onSubmit={handleSubmit} className="space-y-9">
        {/* Question source */}
        <section>
          {sectionTitle("01", 'Where do questions come from?')}
          <Segmented
            ariaLabel="Question source"
            name="source"
            value={useAI ? 'ai' : 'library'}
            onChange={(v) => handleSourceChange(v === 'ai')}
            disabled={busy}
            options={[
              { value: 'library', label: (<span className="inline-flex items-center gap-2"><BookOpenIcon className="h-4 w-4" /> Library</span>), hint: 'Curated question bank' },
              { value: 'ai', label: (<span className="inline-flex items-center gap-2"><SparklesIcon className="h-4 w-4" /> AI</span>), hint: 'Fresh, on any topic' },
            ]}
          />

          {useAI && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="overflow-hidden">
              <label htmlFor="ai-topic" className="form-label mb-2 mt-5">
                Topic
              </label>
              <input
                id="ai-topic"
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="e.g. Python programming, Roman history, 90s hip-hop"
                className="form-input"
                disabled={busy}
                autoFocus
              />
              <p className="mt-1.5 text-xs text-ink-500">Be specific. Narrow topics make sharper questions.</p>
            </motion.div>
          )}
        </section>

        {/* Basics */}
        <section>
          {sectionTitle("02", 'Pace')}
          <div className="grid gap-6 md:grid-cols-[12rem_minmax(0,1fr)]">
            <div>
              <label htmlFor="total-questions" className="form-label mb-2">
                Questions
              </label>
              <div className="flex items-center overflow-hidden rounded-xl bg-ink-950/70 ring-1 ring-white/[0.08]">
                <button
                  type="button"
                  aria-label="Fewer questions"
                  onClick={() => setFormData(prev => ({ ...prev, totalQuestions: Math.max(1, prev.totalQuestions - 1) }))}
                  className="px-4 py-3 text-lg text-ink-300 transition-colors hover:bg-white/5 hover:text-ink-50"
                >
                  −
                </button>
                <input
                  id="total-questions"
                  type="number"
                  min={1}
                  max={50}
                  value={formData.totalQuestions}
                  onChange={(e) => setFormData(prev => ({ ...prev, totalQuestions: parseInt(e.target.value) || 10 }))}
                  className="num w-full min-w-0 appearance-none border-0 bg-transparent py-3 text-center text-xl font-bold text-ink-50 [appearance:textfield] focus:outline-none focus:ring-0 [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  aria-label="More questions"
                  onClick={() => setFormData(prev => ({ ...prev, totalQuestions: Math.min(50, prev.totalQuestions + 1) }))}
                  className="px-4 py-3 text-lg text-ink-300 transition-colors hover:bg-white/5 hover:text-ink-50"
                >
                  +
                </button>
              </div>
              <p className="mt-1.5 text-xs text-ink-500">1 to 50</p>
            </div>

            <div>
              <span className="form-label mb-2 block">Time per question</span>
              <Segmented
                ariaLabel="Time per question"
                name="time"
                columns={4}
                value={formData.timePerQuestion}
                onChange={(v) => setFormData(prev => ({ ...prev, timePerQuestion: v }))}
                options={TIME_OPTIONS.map((o) => ({ value: o.value, label: o.value >= 60 ? `${o.value / 60}m`.replace('1.5m', '90s') : `${o.value}s` }))}
              />
            </div>
          </div>
        </section>

        {/* Categories */}
        {!useAI && (
          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              {sectionTitle("03", 'Categories')}
              {!loadingCategories && categories.length > 0 && (
                <div className="-mt-3 flex gap-1">
                  <Button type="button" variant="ghost" size="sm" onClick={handleSelectAllCategories} disabled={formData.categories.length === categories.length}>
                    All
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={handleDeselectAllCategories} disabled={formData.categories.length === 0}>
                    None
                  </Button>
                </div>
              )}
            </div>

            {loadingCategories ? (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="skeleton h-14 rounded-2xl" />
                ))}
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map(category => (
                  <CheckChip
                    key={category.id}
                    checked={formData.categories.includes(category.id)}
                    onChange={() => handleCategoryToggle(category.id)}
                    title={category.name}
                    sub={category.questionCount ? `${category.questionCount} questions` : undefined}
                  />
                ))}
              </div>
            )}

            {formData.categories.length === 0 && !loadingCategories && (
              <p role="alert" className="mt-2 text-sm text-error-400">
                Pick at least one category.
              </p>
            )}
          </section>
        )}

        {/* Difficulty */}
        <section>
          {sectionTitle(useAI ? '03' : '04', 'Difficulty')}
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {DIFFICULTY_LEVELS.map(level => (
              <CheckChip
                key={level.value}
                checked={formData.difficultyLevels.includes(level.value)}
                onChange={() => handleDifficultyToggle(level.value)}
                title={level.label}
                sub={level.description}
              />
            ))}
          </div>
        </section>

        {/* Question types */}
        <section>
          {sectionTitle(useAI ? '04' : '05', 'Question types')}
          <div className="grid gap-2 sm:grid-cols-3">
            {QUESTION_TYPES.map(type => (
              <CheckChip
                key={type.value}
                checked={formData.questionTypes.includes(type.value)}
                onChange={() => handleQuestionTypeToggle(type.value)}
                title={type.label}
                sub={type.description}
              />
            ))}
          </div>
        </section>

        {/* Game rules */}
        <section>
          {sectionTitle(useAI ? '05' : '06', 'House rules')}
          <div className="divide-y divide-white/[0.05] rounded-2xl bg-ink-950/60 p-1 ring-1 ring-white/[0.06]">
            <SwitchRow
              label="Explain answers"
              description="Show the explanation after each question"
              checked={formData.showExplanations}
              onChange={(v) => setFormData(prev => ({ ...prev, showExplanations: v }))}
            />
            <SwitchRow
              label="Hints"
              description="Let players ask for a hint"
              checked={formData.allowHints}
              onChange={(v) => setFormData(prev => ({ ...prev, allowHints: v }))}
            />
            <SwitchRow
              label="Speed bonus"
              description="Faster correct answers score more"
              checked={formData.timeBonusEnabled}
              onChange={(v) => setFormData(prev => ({ ...prev, timeBonusEnabled: v }))}
            />
          </div>
        </section>
      </form>
    </Modal>
  );
}
