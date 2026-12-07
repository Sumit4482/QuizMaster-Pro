'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { useAuth, useRedirectIfAuthenticated } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AuthShell, EyeToggle, FormAlert } from '@/components/auth/AuthShell';
import { validateLoginForm } from '@/utils/validation';
import { LoginFormData } from '@/types/auth';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const router = useRouter();
  const { login, isLoading, error } = useAuth();
  const [showPw, setShowPw] = React.useState(false);
  
  // Redirect if already authenticated
  useRedirectIfAuthenticated('/dashboard');

  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
  } = useForm<LoginFormData>();

  const onSubmit = async (data: LoginFormData) => {
    // Validate form data
    const validation = validateLoginForm(data);
    if (!validation.isValid) {
      // Set validation errors
      Object.entries(validation.errors).forEach(([field, fieldErrors]) => {
        setError(field as keyof LoginFormData, {
          type: 'manual',
          message: fieldErrors[0] || 'Invalid value',
        });
      });
      return;
    }

    try {
      await login(data);
      // Show success message and redirect
      console.log('Login successful! Redirecting to dashboard...');
      router.push('/dashboard');
    } catch (error: any) {
      // Enhanced error handling with specific field errors
      console.error('Login failed:', error);
      
      // Handle specific login errors
      if (error.code === 'INVALID_CREDENTIALS' || error.code === 'USER_NOT_FOUND') {
        setError('email', {
          type: 'manual',
          message: 'Invalid email or password. Please check your credentials.',
        });
        setError('password', {
          type: 'manual', 
          message: 'Invalid email or password. Please check your credentials.',
        });
      } else if (error.code === 'ACCOUNT_LOCKED') {
        setError('email', {
          type: 'manual',
          message: 'Account is temporarily locked. Please try again later.',
        });
      } else if (error.code === 'EMAIL_NOT_VERIFIED') {
        setError('email', {
          type: 'manual',
          message: 'Please verify your email address before logging in.',
        });
      }
      // The auth store will handle showing the toast error message
    }
  };

  return (
    <AuthShell
      title="Welcome back."
      subtitle="Sign in and pick up where you left off."
      footer={
        <>
          New here?{' '}
          <Link href="/auth/register" className="font-semibold text-volt-400 underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {error && <FormAlert message={error} />}

        <Input
          label="Email"
          inputType="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email', { required: true })}
        />

        <Input
          label="Password"
          inputType={showPw ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Your password"
          error={errors.password?.message}
          rightIcon={<EyeToggle shown={showPw} onToggle={() => setShowPw((v) => !v)} />}
          {...register('password', { required: true })}
        />

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-300">
          <input type="checkbox" className="h-4 w-4 rounded border-ink-600 bg-ink-900 text-volt-400 focus:ring-volt-400/40" {...register('rememberMe')} />
          Keep me signed in
        </label>

        <Button type="submit" size="lg" className="w-full" isLoading={isLoading} loadingText="Signing in…" rightIcon={<span aria-hidden>→</span>}>
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}
