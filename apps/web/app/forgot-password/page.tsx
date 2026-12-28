'use client';

import { Button, Card, HireFlowLogo, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import Link from 'next/link';
import React, { useState } from 'react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
      <Link href="/" className="mb-8">
        <HireFlowLogo />
      </Link>
      <Card className="w-full max-w-md">
        <h1 className="text-xl font-bold text-slate-900">Reset your password</h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter your email to receive password reset instructions.
        </p>

        {submitted ? (
          <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            If an account exists for <strong>{email}</strong>, reset instructions have been issued.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" className="w-full" loading={loading}>
              Send Reset Instructions
            </Button>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-slate-600">
          <Link href="/login" className="font-medium text-indigo-600 hover:underline">
            Back to login
          </Link>
        </p>
      </Card>
    </div>
  );
}
