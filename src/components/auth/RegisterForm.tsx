'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthSwitchLink from './AuthSwitchLink';
import { getNextPath } from '@/lib/utils/redirect';
import { signUpWithEmail } from '@/lib/firebase/auth';
import { friendlyAuthError } from '@/lib/utils/authErrors';
import Button from '../ui/Button';
import Input from '../ui/Input';
import AuthCard, { FormError } from './AuthCard';
import PasswordInput from './PasswordInput';

export default function RegisterForm() {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await signUpWithEmail(email.trim(), password, displayName.trim());
      router.push(getNextPath());
    } catch (err: unknown) {
      setError(friendlyAuthError(err, 'Couldn’t create your account. Please try again.') || '');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle="Split trips, rent and dinners without the awkward maths."
      footer={
        <>
          Already have an account?{' '}
          <AuthSwitchLink href="/login">Sign in</AuthSwitchLink>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />

        <Input
          label="Your name"
          type="text"
          autoComplete="name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="e.g. Wei Ling"
          hint="This is what friends see in your groups."
          required
        />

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

        <PasswordInput
          label="Password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 6 characters."
          minLength={6}
          required
        />

        <Button type="submit" className="w-full" loading={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthCard>
  );
}
