'use client';

import React from 'react';
import { Question, questionUtils } from '@/types/question';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DifficultyPill } from '@/components/quiz/quizUi';

interface QuestionDisplayProps {
  question: Question;
  showAnswer?: boolean;
  showExplanation?: boolean;
  showMetadata?: boolean;
  onAnswer?: (answer: any) => void;
  selectedAnswer?: any;
  isPreview?: boolean;
  compact?: boolean;
}

type OptionState = 'idle' | 'selected' | 'correct' | 'wrong';

const optionClass = (state: OptionState, interactive: boolean) =>
  [
    'group flex w-full items-center gap-3 rounded-xl p-4 text-left transition-[background-color,box-shadow,transform] duration-200',
    state === 'correct'
      ? 'bg-success-400/15 ring-2 ring-success-400'
      : state === 'wrong'
      ? 'bg-error-500/15 ring-2 ring-error-500'
      : state === 'selected'
      ? 'bg-volt-400/10 ring-2 ring-volt-400'
      : 'bg-ink-900 ring-1 ring-white/10',
    interactive && state === 'idle' ? 'cursor-pointer hover:-translate-y-0.5 hover:ring-white/30' : '',
    !interactive ? 'cursor-default' : '',
  ].join(' ');

const keyClass = (state: OptionState) =>
  state === 'correct'
    ? '!border-success-400 !bg-success-400 !text-ink-950'
    : state === 'wrong'
    ? '!border-error-500 !bg-error-500 !text-ink-950'
    : state === 'selected'
    ? '!border-volt-400 !bg-volt-400 !text-ink-950'
    : '';

export function QuestionDisplay({
  question,
  showAnswer = false,
  showExplanation = false,
  showMetadata = false,
  onAnswer,
  selectedAnswer,
  isPreview = false,
  compact = false,
}: QuestionDisplayProps) {
  const typeInfo = questionUtils.formatQuestionType(question.questionType);
  const interactive = !(isPreview || showAnswer);

  const stateFor = (option: unknown): OptionState => {
    const isSelected = selectedAnswer === option;
    if (showAnswer && option === question.correctAnswer) return 'correct';
    if (showAnswer && isSelected) return 'wrong';
    return isSelected ? 'selected' : 'idle';
  };

  const renderMultipleChoice = () => {
    if (!question.options?.options) return null;

    return (
      <div className="space-y-2.5">
        {question.options.options.map((option: any, index: number) => {
          const state = stateFor(option);
          return (
            <button
              key={index}
              type="button"
              onClick={() => onAnswer?.(option)}
              disabled={!interactive}
              className={optionClass(state, interactive)}
            >
              <span className={`keycap shrink-0 ${keyClass(state)}`}>{String.fromCharCode(65 + index)}</span>
              <span className="min-w-0 flex-1 font-medium text-ink-50">{option}</span>
              {state === 'correct' && <span className="shrink-0 font-bold text-success-400">✓</span>}
              {state === 'wrong' && <span className="shrink-0 font-bold text-error-400">✗</span>}
            </button>
          );
        })}
      </div>
    );
  };

  const renderTrueFalse = () => {
    return (
      <div className="grid grid-cols-2 gap-3">
        {[true, false].map((option) => {
          const label = option ? 'True' : 'False';
          const state = stateFor(option);

          return (
            <button
              key={label}
              type="button"
              onClick={() => onAnswer?.(option)}
              disabled={!interactive}
              className={`${optionClass(state, interactive)} justify-center py-6`}
            >
              <span className={`text-2xl font-bold ${option ? 'text-success-400' : 'text-error-400'}`}>{option ? '✓' : '✗'}</span>
              <span className="font-display text-xl font-bold">{label}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderTextInput = () => {
    return (
      <div className="space-y-3">
        <input
          type="text"
          placeholder="Type your answer here…"
          value={selectedAnswer || ''}
          onChange={(e) => onAnswer?.(e.target.value)}
          disabled={!interactive}
          className="form-input !py-3.5 text-base disabled:cursor-not-allowed disabled:opacity-60"
        />
        {showAnswer && (
          <div className="flex items-center gap-2 rounded-xl border border-success-400/30 bg-success-400/10 p-3">
            <span className="text-success-400">✓</span>
            <span className="font-medium text-success-300">Correct answer: {question.correctAnswer}</span>
          </div>
        )}
      </div>
    );
  };

  const renderQuestionContent = () => {
    switch (question.questionType) {
      case 'MULTIPLE_CHOICE':
        return renderMultipleChoice();
      case 'TRUE_FALSE':
        return renderTrueFalse();
      case 'TEXT_INPUT':
        return renderTextInput();
      default:
        return <div className="text-error-400">Unsupported question type</div>;
    }
  };

  if (compact) {
    return (
      <div className="rounded-xl bg-ink-900 p-4 ring-1 ring-white/[0.07]">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 text-sm font-medium text-ink-50">{question.questionText}</h3>
          <div className="flex shrink-0 items-center gap-2">
            <DifficultyPill level={question.difficultyLevel} />
            <span className="text-xs text-ink-500">{typeInfo.icon}</span>
          </div>
        </div>
        {showMetadata && (
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-ink-500">
            <span>{question.points} pts</span>
            <span>{question.estimatedTime}s</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader className="space-y-4">
        {/* Question Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-bold leading-snug text-ink-50 sm:text-2xl">{question.questionText}</h2>
            {question.hints && question.hints.length > 0 && !showAnswer && (
              <div className="mt-2 text-sm text-ink-400">
                <span className="font-semibold text-warning-400">Hint:</span> {question.hints[0]}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <DifficultyPill level={question.difficultyLevel} />
            <span className="text-lg" aria-hidden>{typeInfo.icon}</span>
          </div>
        </div>

        {/* Question Metadata */}
        {showMetadata && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[11px] uppercase tracking-wider text-ink-400">
            <span>{question.points} pts</span>
            <span>{question.estimatedTime}s</span>
            <span>{question.categories.map((c) => c.name).join(', ')}</span>
            {question.tags.length > 0 && <span>#{questionUtils.formatTags(question.tags)}</span>}
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {renderQuestionContent()}

        {/* Explanation */}
        {showExplanation && question.explanation && (
          <div className="mt-6 flex gap-3 rounded-xl border border-volt-400/20 bg-volt-400/[0.06] p-4">
            <span className="text-lg" aria-hidden>💡</span>
            <div>
              <h4 className="eyebrow mb-1 !text-volt-400">Explanation</h4>
              <p className="text-sm text-ink-200">{question.explanation}</p>
            </div>
          </div>
        )}

        {/* Question Statistics */}
        {showMetadata && question.usage && (
          <div className="mt-4 rounded-xl bg-ink-950/60 p-4 ring-1 ring-white/[0.05]">
            <div className="grid grid-cols-2 gap-4 text-center md:grid-cols-4">
              {[
                { v: question.usage.timesUsed, k: 'Times used' },
                { v: `${Math.round(question.usage.successRate)}%`, k: 'Success rate' },
                { v: `${question.usage.averageTime || 0}s`, k: 'Avg time' },
                { v: `v${question.version}`, k: 'Version' },
              ].map((s) => (
                <div key={s.k}>
                  <div className="num text-lg font-bold text-ink-50">{s.v}</div>
                  <div className="eyebrow !text-[10px]">{s.k}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
