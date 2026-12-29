import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { PaperIllustration, WorkspaceMark } from './WorkspaceIdentity';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { AppearanceSettings, useAppearance } from './AppearanceSettings';

type Mode = 'signin' | 'signup' | 'forgot';
const fieldClass = 'min-h-12 w-full rounded-lg border border-input bg-input-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
const submitClass = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait';
const linkClass = 'inline-flex min-h-11 items-center justify-center rounded-md px-2 text-sm font-semibold text-accent-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring';

export function LoginPage() {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const requestedNext = search.get('next') ?? '';
  const next = /^\/join-project#[0-9a-f-]{36}$/i.test(requestedNext) ? requestedNext : '/';
  const { signIn, signUp } = useAuth();
  const appearance = useAppearance();

  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    setLoading(false);
    if (error) { setError(error.message); } else { setResetSent(true); }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (mode === 'signin') {
      const { error } = await signIn(email, password);
      if (error) {
        setError(error);
        setLoading(false);
      } else {
        navigate(next, { replace: true });
      }
    } else {
      if (!name.trim()) {
        setError('Please enter your full name.');
        setLoading(false);
        return;
      }
      const { error, confirmed } = await signUp(email, password, name.trim());
      if (error) {
        setError(error);
        setLoading(false);
      } else if (confirmed) {
        // Email confirmation disabled — user is logged in immediately
        navigate(next, { replace: true });
      } else {
        // Confirmation email sent
        setSignupSuccess(true);
        setLoading(false);
      }
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setSignupSuccess(false);
    setResetSent(false);
    setName('');
    setEmail('');
    setPassword('');
  }

  return (
    <main className="grid min-h-dvh bg-background text-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="hidden min-w-0 flex-col justify-between overflow-hidden border-r border-sidebar-border bg-sidebar p-10 text-sidebar-foreground lg:flex xl:p-14">
        <div className="flex items-center gap-3 text-sm font-semibold"><WorkspaceMark light /> Research Workspace</div>
        <div className="mx-auto w-full max-w-xl py-9">
          <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-accent-foreground">For student researchers</p>
          <p className="max-w-[12ch] font-serif text-5xl leading-[1.03] tracking-tight xl:text-7xl">From first notes to final paper.</p>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-muted-foreground">Keep your projects, sources, and paper drafts together as your research takes shape.</p>
          <PaperIllustration className="ml-auto mt-5 h-auto max-h-72 w-full max-w-md" />
        </div>
        <div className="border-t border-sidebar-border pt-5 text-sm text-muted-foreground">Projects <span aria-hidden="true" className="px-1.5">/</span> Paper versions <span aria-hidden="true" className="px-1.5">/</span> Personal library</div>
      </aside>
      <div className="relative flex min-w-0 flex-col items-center justify-center px-5 py-8 sm:p-10">
        <div className="mb-4 flex w-full max-w-[420px] items-center justify-between lg:absolute lg:right-6 lg:top-6 lg:mb-0 lg:w-auto lg:max-w-none lg:justify-end">
          <div className="flex items-center gap-3 text-sm font-semibold lg:hidden"><WorkspaceMark /> Research Workspace</div>
          <AppearanceSettings {...appearance} />
        </div>
        <div className="w-full max-w-[420px]">
          <div className="mb-6">
            <p className="mb-2 text-sm font-semibold text-accent-foreground">Your research workspace</p>
            <h1 className="font-serif text-4xl leading-tight tracking-tight">{signupSuccess || resetSent ? 'Check your inbox' : mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Welcome back'}</h1>
            {mode === 'signin' && <p className="mt-2 text-sm text-muted-foreground">Sign in to pick up where you left off.</p>}
          </div>
        <div className="rounded-xl border border-border bg-card p-5 sm:p-7">
          {/* Tab switcher — hidden on forgot */}
          {mode !== 'forgot' && !signupSuccess && (
            <div className="mb-6 flex rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                aria-pressed={mode === 'signin'}
                className={`min-h-11 flex-1 rounded-md text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring ${
                  mode === 'signin'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                aria-pressed={mode === 'signup'}
                className={`min-h-11 flex-1 rounded-md text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring ${
                  mode === 'signup'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Create account
              </button>
            </div>
          )}

          {mode === 'forgot' ? (
            resetSent ? (
              <div className="py-4 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-green-200 bg-green-50">
                  <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h2 className="mb-1 text-base font-semibold text-foreground">Reset email sent</h2>
                <p className="mb-6 text-sm text-muted-foreground">
                  Check <span className="font-medium text-foreground">{email}</span> for a link to reset your password.
                </p>
                <button type="button" onClick={() => switchMode('signin')} className={linkClass}>
                  Back to sign in
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgot} className="space-y-4">
                <div className="mb-1">
                  <p className="text-sm text-muted-foreground">Enter your email and we’ll send you a reset link.</p>
                </div>
                <div>
                  <label htmlFor="reset-email" className="mb-1.5 block text-sm font-medium">Email address</label>
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@university.edu"
                    autoComplete="email"
                    required
                    className={fieldClass}
                  />
                </div>
                {error && (
                  <div role="alert" className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-700">
                    <svg className="w-4 h-4 mt-0.5 flex-none text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{error}</span>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className={submitClass}
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loading ? 'Sending…' : 'Send reset link'}
                </button>
                <button type="button" onClick={() => switchMode('signin')} className={`${linkClass} w-full`}>
                  Back to sign in
                </button>
              </form>
            )
          ) : signupSuccess ? (
            <div className="py-4 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-green-200 bg-green-50">
                <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="mb-1 text-base font-semibold text-foreground">Check your email</h3>
              <p className="mb-6 text-sm text-muted-foreground">
                We sent a confirmation link to <span className="font-medium text-foreground">{email}</span>.
                Click it to activate your account.
              </p>
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={linkClass}
              >
                Back to sign in
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label htmlFor="account-name" className="mb-1.5 block text-sm font-medium">
                    Full name
                  </label>
                  <input
                    id="account-name"
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Your full name"
                    autoComplete="name"
                    required
                    className={fieldClass}
                  />
                </div>
              )}

              <div>
                <label htmlFor="account-email" className="mb-1.5 block text-sm font-medium">
                  Email address
                </label>
                <input
                  id="account-email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  autoComplete="email"
                  required
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="account-password" className="mb-1.5 block text-sm font-medium">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="account-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={mode === 'signup' ? 6 : undefined}
                    className={`${fieldClass} pr-14`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-0.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div role="alert" className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-700">
                  <svg className="w-4 h-4 mt-0.5 flex-none text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={submitClass}
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading
                  ? (mode === 'signin' ? 'Signing in…' : 'Creating account…')
                  : (mode === 'signin' ? 'Sign in' : 'Create account')
                }
              </button>

              {mode === 'signup' && (
                <p className="text-center text-sm leading-relaxed text-muted-foreground">
                  If email confirmation is required, we’ll send you an activation link.
                </p>
              )}

              {mode === 'signin' && (
                <p className="text-center">
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className={linkClass}
                  >
                    Forgot your password?
                  </button>
                </p>
              )}
            </form>
          )}
        </div>

        </div>
      </div>
    </main>
  );
}
