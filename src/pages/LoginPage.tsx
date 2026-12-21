import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Film } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { UsernameStatusText } from '../components/ui/UsernameStatusText';
import { useAuth } from '../hooks/useAuth';
import { useUsernameAvailability } from '../hooks/useUsernameAvailability';
import {
  checkUsernameAvailable,
  isValidUsername,
  signInWithEmail,
  signUpWithEmail,
} from '../lib/auth';

type AuthMode = 'signin' | 'signup';

function isDuplicateUsernameError(err: unknown): boolean {
  if (!(err instanceof Error)) {
    return false;
  }
  const msg = err.message.toLowerCase();
  return (
    msg.includes('duplicate') ||
    msg.includes('unique') ||
    msg.includes('profiles_username_key') ||
    msg.includes('database error saving new user')
  );
}

export function LoginPage() {
  const { session, isConfigured, sessionExpired, clearSessionExpired } = useAuth();
  const location = useLocation();
  const locationState = location.state as {
    from?: string;
    sessionExpired?: boolean;
  } | null;
  const from = locationState?.from ?? '/';
  const showExpiredMessage = Boolean(
    sessionExpired || locationState?.sessionExpired
  );

  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { status: usernameStatus } = useUsernameAvailability(
    mode === 'signup' ? username : ''
  );

  if (session) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (!isConfigured) {
      setErrorMessage(
        'Supabase environment variables are missing. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.'
      );
      return;
    }

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email and password.');
      return;
    }

    if (mode === 'signup') {
      const cleanUsername = username.trim();
      if (!isValidUsername(cleanUsername)) {
        setErrorMessage(
          'Username must be 3–20 lowercase letters, numbers, or underscores.'
        );
        return;
      }

      if (password.length < 6) {
        setErrorMessage('Password must be at least 6 characters.');
        return;
      }

      setIsSubmitting(true);
      try {
        const available = await checkUsernameAvailable(cleanUsername);
        if (!available) {
          setErrorMessage('That username is already taken.');
          setIsSubmitting(false);
          return;
        }

        const result = await signUpWithEmail(
          email.trim(),
          password,
          cleanUsername,
          displayName.trim() || undefined
        );

        if (result.needsEmailConfirmation) {
          setInfoMessage(
            'Account created. Check your email to confirm your address before signing in.'
          );
          setMode('signin');
        }
      } catch (err) {
        if (isDuplicateUsernameError(err)) {
          setErrorMessage('That username was just taken, try another.');
        } else {
          setErrorMessage(err instanceof Error ? err.message : 'Sign up failed.');
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      clearSessionExpired();
      await signInWithEmail(email.trim(), password);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-4 py-12">
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-6 md:p-8">
        <div className="mb-6 flex items-center gap-2.5">
          <Film className="h-6 w-6 text-pink" aria-hidden="true" />
          <h1 className="font-display text-xl font-bold text-text">Binged</h1>
        </div>

        <p className="mb-6 text-sm text-muted">
          {mode === 'signin'
            ? 'Sign in to track your movies, series, and stats.'
            : 'Create an account to start logging movies and series.'}
        </p>

        {!isConfigured ? (
          <div
            role="status"
            className="mb-5 rounded-btn border border-border bg-surface-2 px-3 py-2.5 text-xs text-muted"
          >
            Environment not configured yet. Copy <code className="text-teal">.env.example</code> to{' '}
            <code className="text-teal">.env</code> to connect Supabase.
          </div>
        ) : null}

        {showExpiredMessage && !errorMessage ? (
          <div
            role="status"
            className="mb-5 rounded-btn border border-pink bg-surface-2 px-3 py-2.5 text-sm text-pink"
          >
            Your session ended. Please sign in again.
          </div>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="mb-5 rounded-btn border border-pink bg-surface-2 px-3 py-2.5 text-sm text-pink"
          >
            {errorMessage}
          </div>
        ) : null}

        {infoMessage ? (
          <div
            role="status"
            className="mb-5 rounded-btn border border-teal bg-surface-2 px-3 py-2.5 text-sm text-teal"
          >
            {infoMessage}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          {mode === 'signup' ? (
            <>
              <div className="space-y-1.5">
                <Input
                  label="Username"
                  type="text"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  prefix="@"
                  placeholder="alex_watches"
                  maxLength={20}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                />
                <UsernameStatusText status={usernameStatus} />
              </div>

              <Input
                label="Display name"
                type="text"
                name="displayName"
                autoComplete="name"
                placeholder="Alex"
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </>
          ) : null}

          <Input
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            placeholder="At least 6 characters"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Button type="submit" className="w-full" isLoading={isSubmitting}>
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </Button>
        </form>

        <div className="mt-6 border-t border-border pt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setErrorMessage(null);
              setInfoMessage(null);
            }}
            className="min-h-[44px] px-2 text-sm font-medium text-muted transition-colors duration-150 ease-out hover:text-teal"
          >
            {mode === 'signin'
              ? 'Need an account? Sign up'
              : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}
