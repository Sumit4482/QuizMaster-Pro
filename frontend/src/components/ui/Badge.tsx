'use client';

import React from 'react';
import { cn } from '@/utils/ui';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

const badgeVariants = {
  default: 'bg-volt-400 text-ink-950',
  secondary: 'bg-ink-700 text-ink-100',
  destructive: 'bg-error-500/15 text-error-400 ring-1 ring-inset ring-error-500/30',
  outline: 'text-ink-200 ring-1 ring-inset ring-white/15',
};

const badgeSizes = {
  sm: 'px-2 py-0.5 text-[10px]',
  md: 'px-2.5 py-1 text-xs',
  lg: 'px-3 py-1.5 text-sm',
};

export const Badge: React.FC<BadgeProps> = ({ className, variant = 'default', size = 'md', children, ...props }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-md font-mono font-semibold uppercase tracking-wider',
      badgeVariants[variant],
      badgeSizes[size],
      className
    )}
    {...props}
  >
    {children}
  </span>
);
