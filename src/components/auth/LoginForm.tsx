'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthSwitchLink from './AuthSwitchLink';
import { getNextPath } from '@/lib/utils/redirect';
import { resetPassword, signInWithEmail } from '@/lib/firebase/auth';
import { friendlyAuthError } from '@/lib/utils/authErrors';
import Button from '../ui/Button';
import Input from '../ui/Input';
import AuthCard, { FormError } from './AuthCard';
import PasswordInput from './PasswordInput';

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const router = useRouter();

  const forgotPassword = async () => {
    setError('');
    setNotice('');
    const address = email.trim();
    if (!address) {
      setError('Type your email above first, then tap “Forgot password?” again.');
      return;
    }
    try {
      await resetPassword(address);
      // Firebase doesn't say whether the account exists (so nobody can probe for emails)
      setNotice(`If there’s an account for ${address}, we’ve emailed it a link to set a new password.`);
    } catch (err: unknown) {
      setError(friendlyAuthError(err, 'Couldn’t send the email. Please try again.') || '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await signInWithEmail(email.trim(), password);
      router.push(getNextPath());
    } catch (err: unknown) {
      setError(friendlyAuthError(err, 'Couldn’t sign you in. Please try again.') || '');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to see who owes what."
      footer={
        <>
          New to Ah Long?{' '}
          <AuthSwitchLink href="/register">Create an account</AuthSwitchLink>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
        <FormError message={error} />
        {notice && <p role="status" className="p-3 rounded-lg bg-accent-soft text-fg-2 text-sm">{notice}</p>}

        <Input
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
        />

        <div>
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <div className="mt-1.5 flex justify-end">
            <button type="button" onClick={forgotPassword} className="text-xs font-semibold text-accent hover:underline rounded focus-ring">
              Forgot password?
            </button>
          </div>
        </div>

        <Button type="submit" className="w-full" loading={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthCard>
  );
}
