'use client';

import { Button, Card, HireFlowLogo, Input } from '@/components/ui/primitives';
import { apiFetch, ApiError } from '@/lib/api';
import { AuthUser, useAuth } from '@/lib/auth-context';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [demoLoadingRole, setDemoLoadingRole] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const signInWithCredentials = async (values: LoginForm) => {
    setServerError(null);
    try {
      const res = await apiFetch<{ user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setUser(res.user);
      if (res.user.role === 'RECRUITER') router.push('/recruiter/dashboard');
      else if (res.user.role === 'ADMIN') router.push('/admin/dashboard');
      else router.push('/candidate/dashboard');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in');
    }
  };

  const onSubmit = async (values: LoginForm) => {
    await signInWithCredentials(values);
  };

  const handleDemoLogin = async (role: 'CANDIDATE' | 'RECRUITER' | 'ADMIN', email: string) => {
    setDemoLoadingRole(role);
    await signInWithCredentials({ email, password: 'HireFlow@2026!' });
    setDemoLoadingRole(null);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <Link href="/" className="mb-8">
        <HireFlowLogo />
      </Link>
      <Card className="w-full max-w-md">
        <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-500">Sign in to your HireFlow AI account</p>

        {serverError && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
            <Input type="email" placeholder="you@company.com" {...register('email')} />
            {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Password</label>
              <Link href="/forgot-password" className="text-xs font-medium text-indigo-600 hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input type="password" placeholder="••••••••" {...register('password')} />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" loading={isSubmitting}>
            Sign In
          </Button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <p className="mb-2.5 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
            1-Click Portfolio Demo Access
          </p>
          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={demoLoadingRole === 'CANDIDATE'}
              onClick={() => void handleDemoLogin('CANDIDATE', 'alex.rivera@example.com')}
            >
              Candidate
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={demoLoadingRole === 'RECRUITER'}
              onClick={() => void handleDemoLogin('RECRUITER', 'recruiter@novatech.io')}
            >
              Recruiter
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={demoLoadingRole === 'ADMIN'}
              onClick={() => void handleDemoLogin('ADMIN', 'admin@hireflow.ai')}
            >
              Admin
            </Button>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="font-semibold text-indigo-600 hover:underline">
            Create one
          </Link>
        </p>
      </Card>
    </div>
  );
}
