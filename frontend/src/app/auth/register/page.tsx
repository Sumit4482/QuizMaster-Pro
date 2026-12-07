'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { useAuth, useRedirectIfAuthenticated } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AuthShell, EyeToggle } from '@/components/auth/AuthShell';
import { validateRegisterForm, getPasswordStrength } from '@/utils/validation';
import { RegisterFormData } from '@/types/auth';

export default function RegisterPage() {
  const router = useRouter();
  const { register: registerUser, isLoading } = useAuth();
  const [showPw, setShowPw] = React.useState(false);
  
  // Redirect if already authenticated
  useRedirectIfAuthenticated('/dashboard');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
    setError,
  } = useForm<RegisterFormData>();

  const watchedPassword = watch('password', '');
  const passwordStrength = getPasswordStrength(watchedPassword || '');

  const onSubmit = async (data: RegisterFormData) => {
    // Clear previous errors
    Object.keys(errors).forEach(key => {
      setError(key as keyof RegisterFormData, { message: '' });
    });

    // Validate form data
    const validation = validateRegisterForm(data);
    if (!validation.isValid) {
      // Set validation errors
      Object.entries(validation.errors).forEach(([field, fieldErrors]) => {
        setError(field as keyof RegisterFormData, {
          type: 'manual',
          message: fieldErrors[0] || 'Invalid value',
        });
      });
      return;
    }

    try {
      await registerUser({
        email: data.email,
        username: data.username,
        password: data.password,
        ...(data.firstName && { firstName: data.firstName }),
        ...(data.lastName && { lastName: data.lastName }),
      });
      
      // Show success message and redirect
      console.log('Registration successful! Redirecting to dashboard...');
      router.push('/dashboard');
    } catch (error: any) {
      // Enhanced error handling with specific field errors
      console.error('Registration failed:', error);
      
      // Handle specific field errors from API
      if (error.code === 'RESOURCE_ALREADY_EXISTS') {
        if (error.message?.toLowerCase().includes('email')) {
          setError('email', {
            type: 'manual',
            message: 'This email is already registered. Try logging in instead.',
          });
        } else if (error.message?.toLowerCase().includes('username')) {
          setError('username', {
            type: 'manual',
            message: 'This username is already taken. Please choose a different one.',
          });
        }
      } else if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details?.errors)) {
        // Backend (Joi) validation: { errors: [{ field, message }] }
        error.details.errors.forEach((e: { field: string; message: string }) => {
          setError(e.field as keyof RegisterFormData, {
            type: 'manual',
            message: String(e.message).replace(/"/g, ''),
          });
        });
      } else if (error.code === 'VALIDATION_FAILED' && error.details?.fields) {
        // Handle backend validation errors
        Object.entries(error.details.fields).forEach(([field, message]) => {
          setError(field as keyof RegisterFormData, {
            type: 'manual',
            message: message as string,
          });
        });
      }
      // The auth store will handle showing the toast error message
    }
  };

  const strengthIndex = ['very-weak', 'weak', 'fair', 'good', 'strong'].indexOf(passwordStrength.strength) + 1;
  const strengthTone =
    strengthIndex >= 5 ? 'bg-success-400' : strengthIndex === 4 ? 'bg-volt-400' : strengthIndex === 3 ? 'bg-warning-400' : 'bg-error-500';

  return (
    <AuthShell
      title="Join the game."
      subtitle="Create a free account to play solo, host rooms, and track your streaks."
      footer={
        <>
          Already playing?{' '}
          <Link href="/auth/login" className="font-semibold text-volt-400 underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="First name" placeholder="Ada" autoComplete="given-name" error={errors.firstName?.message} {...register('firstName')} />
          <Input label="Last name" placeholder="Lovelace" autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
        </div>

        <Input label="Email" inputType="email" autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register('email', { required: true })} />

        <Input label="Username" autoComplete="username" placeholder="quizwhiz" error={errors.username?.message} {...register('username', { required: true })} />

        <div>
          <Input
            label="Password"
            inputType={showPw ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            error={errors.password?.message}
            rightIcon={<EyeToggle shown={showPw} onToggle={() => setShowPw((v) => !v)} />}
            {...register('password', { required: true })}
          />
          {watchedPassword && (
            <div className="mt-3" aria-live="polite">
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                    <span
                      className={`block h-full rounded-full transition-all duration-500 ease-out ${n <= strengthIndex ? `w-full ${strengthTone}` : 'w-0'}`}
                    />
                  </span>
                ))}
              </div>
              <p className="mt-2 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-ink-400">
                <span>Strength: <span className="text-ink-100">{passwordStrength.strength.replace('-', ' ')}</span></span>
                {passwordStrength.feedback[0] && <span className="normal-case tracking-normal text-ink-500">{passwordStrength.feedback[0]}</span>}
              </p>
            </div>
          )}
        </div>

        <Input
          label="Confirm password"
          inputType={showPw ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Repeat password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword', { required: true })}
        />

        <Button type="submit" size="lg" className="w-full" isLoading={isLoading} loadingText="Creating account…" rightIcon={<span aria-hidden>→</span>}>
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
