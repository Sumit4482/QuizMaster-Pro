import React from 'react';
import { clsx } from 'clsx';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  shadow?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  border?: boolean;
  hover?: boolean;
}

interface CardHeaderProps {
  children: React.ReactNode;
  className?: string;
  border?: boolean;
}

interface CardContentProps {
  children: React.ReactNode;
  className?: string;
}

interface CardFooterProps {
  children: React.ReactNode;
  className?: string;
  border?: boolean;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    {
      children,
      className,
      padding = 'md',
      shadow = 'sm',
      border = true,
      hover = false,
      ...props
    },
    ref
  ) => {
    const paddingClasses = {
      none: '',
      sm: 'p-3',
      md: 'p-6',
      lg: 'p-8',
      xl: 'p-10',
    };

    const shadowClasses = {
      none: '',
      sm: '',
      md: 'shadow-lift',
      lg: 'shadow-lift',
      xl: 'shadow-lift',
    };

    return (
      <div
        ref={ref}
        className={clsx(
          'rounded-2xl bg-ink-900',
          paddingClasses[padding],
          shadowClasses[shadow],
          {
            'ring-1 ring-white/[0.07]': border,
            'transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-0.5 hover:ring-white/20': hover,
          },
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

const CardHeader = React.forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ children, className, border = true, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={clsx(
          'card-header',
          {
            'border-b border-white/[0.07] pb-4 mb-4': border,
          },
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

const CardContent = React.forwardRef<HTMLDivElement, CardContentProps>(
  ({ children, className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={clsx('', className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

const CardFooter = React.forwardRef<HTMLDivElement, CardFooterProps>(
  ({ children, className, border = true, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={clsx(
          {
            'border-t border-white/[0.07] pt-4 mt-4': border,
          },
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';
CardHeader.displayName = 'CardHeader';
CardContent.displayName = 'CardContent';
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardContent, CardFooter };
