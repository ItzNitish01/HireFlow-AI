'use client';

import { Button, Card, HireFlowLogo, Input } from '@/components/ui/primitives';
import { apiFetch, ApiError } from '@/lib/api';
import Link from 'next/link';
import React, { useState } from 'react';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      setStatus({ type: 'ok', msg: 'Password reset successfully. You can now log in.' });
    } catch (err) {
      setStatus({
        type: 'err',
        msg: err instanceof ApiError ? err.message : 'Unable to reset password',
      });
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
        <h1 className="text-xl font-bold text-slate-900">Set new password</h1>
        {status && (
          <div
            className={`mt-4 rounded-lg p-3 text-sm ${
              status.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-rose-50 text-rose-700'
            }`}
          >
            {status.msg}
          </div>
        )}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <Input
            required
            placeholder="Reset token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <Input
            type="password"
            required
            minLength={8}
            placeholder="New password (min. 8 characters)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Button type="submit" className="w-full" loading={loading}>
            Update Password
          </Button>
        </form>
      </Card>
    </div>
  );
}
