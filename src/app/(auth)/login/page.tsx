'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { useAuth } from '@/contexts/AuthContext';
import { Button, FormError } from '@/components/ui';

function messageFromLoginError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const message = err.response?.data?.message;
    if (typeof message === 'string' && message.trim() !== '') {
      return message;
    }
    if (Array.isArray(message)) {
      const text = message.filter((item) => typeof item === 'string' && item.trim() !== '').join(', ');
      if (text) return text;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Login gagal. Periksa email dan kata sandi.';
}

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.push('/dashboard');
    }
  }, [isLoading, isAuthenticated, router]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setSubmitting(false);
      setError(messageFromLoginError(err));
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-primary-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-md space-y-6 sm:space-y-8">
      <div className="text-center">
        <img src="/logo.png" alt="HRMS" className="mx-auto h-12 sm:h-16 w-auto object-contain" />
        <h2 className="mt-4 sm:mt-6 text-2xl sm:text-3xl font-bold text-warm-900">Masuk ke HRMS</h2>
        <p className="mt-1.5 sm:mt-2 text-sm text-warm-500 max-w-sm mx-auto">
          Gunakan email dan kata sandi akun HRMS.
        </p>
      </div>
      <form
        onSubmit={handleSubmit}
        className="bg-white py-6 sm:py-8 px-5 sm:px-7 shadow-elevated rounded-2xl border border-warm-200 space-y-5"
      >
        {error && <FormError message={error} />}
        <label className="block text-sm font-medium text-warm-700">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 w-full rounded-lg border border-warm-300 px-3 py-2"
          />
        </label>
        <label className="block text-sm font-medium text-warm-700">
          Kata sandi
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 w-full rounded-lg border border-warm-300 px-3 py-2"
          />
        </label>
        <Button type="submit" className="w-full h-12" loading={submitting} disabled={submitting}>
          Masuk
        </Button>
      </form>
    </div>
  );
}