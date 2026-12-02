'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { useMounted } from '@/lib/hooks/useMounted';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useAuth } from '@/lib/contexts/AuthContext';
import { changePassword, resetPassword, signOut, updateDisplayName } from '@/lib/firebase/auth';
import PasswordInput from '@/components/auth/PasswordInput';
import { renameInGroups } from '@/lib/services/groupService';
import { friendlyAuthError } from '@/lib/utils/authErrors';
import Input from '@/components/ui/Input';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import BackLink from '@/components/ui/BackLink';
import { usePalette } from '@/lib/hooks/usePalette';
import { PALETTES, PALETTE_INFO } from '@/lib/utils/palette';

const THEMES = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const { palette, setPalette } = usePalette();

  const name = user?.displayName || '';
  const initial = (name || user?.email || '?').charAt(0).toUpperCase();
  // Google accounts have no password here to change
  const hasPassword = !!user?.providerData.some((p) => p.providerId === 'password');

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const closePassword = () => { setChangingPassword(false); setCurrentPw(''); setNewPw(''); setPwError(''); };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPw.length < 6) { setPwError('Use at least 6 characters.'); return; }
    if (newPw === currentPw) { setPwError('That’s the same as your current password.'); return; }
    setSavingPw(true);
    try {
      await changePassword(currentPw, newPw);
      toast.success('Password changed');
      closePassword();
    } catch (err) {
      const code = (err as { code?: string }).code;
      // Here a mismatch can only be the current password (the email is your own)
      setPwError(code === 'auth/invalid-credential' || code === 'auth/wrong-password'
        ? 'That’s not your current password.'
        : friendlyAuthError(err, 'Couldn’t change your password. Please try again.') || '');
    } finally {
      setSavingPw(false);
    }
  };

  const startEditing = () => { setDraft(name); setEditing(true); };

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = draft.trim();
    if (!user || !next || next === name) { setEditing(false); return; }
    setSaving(true);
    try {
      await updateDisplayName(next);
      refreshUser();
    } catch {
      toast.error('Couldn’t change your name. Please try again.');
      setSaving(false);
      return;
    }
    // Each group keeps its own copy of your name, so friends see the new one there too
    try {
      await renameInGroups(user.uid, next);
      toast.success('Name changed');
    } catch {
      toast.error('Your name changed, but not in your groups yet. Try saving it again in a moment.');
    }
    setSaving(false);
    setEditing(false);
  };

  const sendReset = async () => {
    if (!user?.email) return;
    setSendingReset(true);
    try {
      await resetPassword(user.email);
      setResetSent(true);
    } catch (err) {
      toast.error(friendlyAuthError(err, 'Couldn’t send the email. Please try again.') || 'Couldn’t send the email.');
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto">
      <BackLink href="/dashboard">Your groups</BackLink>
      <h1 className="text-2xl font-bold tracking-tight text-fg mb-5">Profile</h1>

      <div className="space-y-4">
        <Card>
          {editing ? (
            <form onSubmit={saveName} className="space-y-3">
              <Input
                label="Your name"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={50}
                autoComplete="name"
                hint="Friends see this in your groups."
                required
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
                <Button type="submit" size="sm" loading={saving}>Save</Button>
              </div>
            </form>
          ) : (
            <div className="flex items-center gap-4">
              <span className="h-14 w-14 shrink-0 rounded-full bg-accent-soft text-accent text-xl font-bold flex items-center justify-center" aria-hidden>
                {initial}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold text-fg truncate">{name || 'No name set'}</p>
                <p className="text-sm text-fg-muted truncate">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={startEditing}
                className="shrink-0 h-9 px-3 rounded-lg text-xs font-semibold text-accent bg-accent-soft hover:opacity-90 focus-ring"
              >
                Edit name
              </button>
            </div>
          )}

          {hasPassword && (
            <div className="mt-4 pt-4 border-t border-line">
              {changingPassword ? (
                <form onSubmit={savePassword} className="space-y-3">
                  <p className="text-sm font-semibold text-fg">Change password</p>
                  {pwError && <p role="alert" className="p-3 rounded-lg bg-danger-soft text-danger text-sm">{pwError}</p>}
                  <PasswordInput
                    label="Current password"
                    autoComplete="current-password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    required
                    autoFocus
                  />
                  <PasswordInput
                    label="New password"
                    autoComplete="new-password"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    hint="At least 6 characters."
                    minLength={6}
                    required
                  />
                  <div className="flex items-center justify-between gap-2">
                    {/* Forgot the current one? Then the only way is the email link */}
                    {resetSent ? (
                      <p className="text-xs text-fg-muted" role="status">Link sent to {user?.email}. Check Junk too.</p>
                    ) : (
                      <button type="button" onClick={sendReset} disabled={sendingReset} className="text-xs font-semibold text-accent hover:underline rounded focus-ring disabled:opacity-50">
                        {sendingReset ? 'Sending…' : 'Forgot it? Email me a link'}
                      </button>
                    )}
                    <div className="flex gap-2 shrink-0">
                      <Button type="button" variant="ghost" size="sm" onClick={closePassword} disabled={savingPw}>Cancel</Button>
                      <Button type="submit" size="sm" loading={savingPw}>Save</Button>
                    </div>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setChangingPassword(true)}
                  className="w-full flex items-center justify-between gap-3 text-left text-sm font-medium text-fg rounded-lg focus-ring"
                >
                  Change password
                  <span className="text-fg-muted" aria-hidden>›</span>
                </button>
              )}
            </div>
          )}
        </Card>

        <Card title="Appearance">
          <div className="grid grid-cols-3 p-1 gap-1 rounded-xl bg-surface-muted" role="group" aria-label="Light or dark mode">
            {THEMES.map((t) => {
              const active = mounted && theme === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(t.value)}
                  className={`px-2 py-2 text-sm font-medium rounded-lg transition-colors focus-ring ${
                    active ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs font-medium text-fg-muted mt-4 mb-2">Colour</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Colour theme">
            {PALETTES.map((p) => {
              const info = PALETTE_INFO[p];
              const active = mounted && palette === p;
              return (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPalette(p)}
                  title={info.description}
                  className={`text-left rounded-xl border-2 p-1.5 transition-colors focus-ring ${
                    active ? 'border-accent-line bg-accent-soft' : 'border-line hover:border-line-strong'
                  }`}
                >
                  {/* Mini preview of the palette */}
                  <span
                    className="block rounded-lg p-1.5 border"
                    style={{ backgroundColor: info.canvas, borderColor: info.line }}
                    aria-hidden
                  >
                    <span
                      className="block h-4 rounded-md"
                      style={{ background: `linear-gradient(135deg, ${info.brandFrom}, ${info.brandTo})` }}
                    />
                    <span className="mt-1 flex gap-1">
                      <span className="flex-1 h-3.5 rounded border" style={{ backgroundColor: info.surface, borderColor: info.line }} />
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: info.accent }} />
                    </span>
                  </span>
                  <span className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                    <span className="text-xs font-semibold text-fg truncate">{info.name}</span>
                    {active && <span className="text-accent text-xs" aria-hidden>✓</span>}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-fg-muted">Saved on this device.</p>
        </Card>

        <Button
          variant="secondary"
          className="w-full"
          onClick={async () => {
            await signOut();
            router.push('/login');
          }}
        >
          Sign out
        </Button>
      </div>
    </div>
  );
}
