'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/ui';

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'success' | 'warning' | 'danger';
  showValue?: boolean;
}

const progressSizes = { sm: 'h-1', md: 'h-2', lg: 'h-3' };

const progressVariants = {
  default: 'bg-volt-400 shadow-[0_0_14px_rgba(214,255,58,0.55)]',
  success: 'bg-success-400',
  warning: 'bg-warning-400',
  danger: 'bg-error-500',
};

export const Progress: React.FC<ProgressProps> = ({
  value,
  max = 100,
  size = 'md',
  variant = 'default',
  showValue = false,
  className,
  ...props
}) => {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

  return (
    <div className={cn('w-full', className)} {...props}>
      <div className={cn('w-full overflow-hidden rounded-full bg-white/[0.07]', progressSizes[size])}>
        <motion.div
          className={cn('h-full rounded-full', progressVariants[variant])}
          initial={false}
          animate={{ width: `${percentage}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />
      </div>
      {showValue && (
        <div className="mt-1.5 flex justify-between font-mono text-xs text-ink-400">
          <span>{Math.round(percentage)}%</span>
          <span>{value}/{max}</span>
        </div>
      )}
    </div>
  );
};
