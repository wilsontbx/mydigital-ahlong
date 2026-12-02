'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/contexts/AuthContext';
import { joinGroupByCode } from '@/lib/services/groupService';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import toast from 'react-hot-toast';
import { routes } from '@/lib/routes';

const CODE_LENGTH = 6;

/** The code from what was typed or pasted — a bare code, or a whole invite link (…/groups/join?code=ABC123). */
function parseCode(raw: string): string {
  const fromLink = raw.match(/[?&]code=([A-Za-z0-9]+)/);
  return (fromLink ? fromLink[1] : raw).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}

export default function JoinGroupForm() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Invite links look like /groups/join?code=ABC123
  const [code, setCode] = useState(() => parseCode(searchParams.get('code') || ''));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (code.length !== CODE_LENGTH) {
      setError(`Invite codes are ${CODE_LENGTH} characters long.`);
      return;
    }
    setError('');
    setLoading(true);

    try {
      const groupId = await joinGroupByCode(code, {
        uid: user.uid,
        displayName: user.displayName || 'User',
      });
      toast.success('You’re in! Welcome to the group.');
      router.push(routes.group(groupId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t join with that code. Check it and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Invite code"
        value={code}
        onChange={(e) => {
          setError('');
          setCode(parseCode(e.target.value));
        }}
        // Dots, not a sample code — "ABC123" looked like it was already filled in.
        // No maxLength: a pasted invite link is longer than the code it holds.
        placeholder="••••••"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        required
        autoFocus
        error={error}
        className="text-center text-2xl tracking-[0.4em] font-mono font-semibold uppercase"
      />
      <Button type="submit" loading={loading} size="lg" className="w-full" disabled={code.length !== CODE_LENGTH}>
        Join group
      </Button>
    </form>
  );
}
