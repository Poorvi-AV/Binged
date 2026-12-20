import { useEffect, useState } from 'react';
import { checkUsernameAvailable, isValidUsername } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';

export type UsernameStatus =
  | 'idle'
  | 'invalid'
  | 'unchanged'
  | 'checking'
  | 'available'
  | 'taken'
  | 'error';

export function useUsernameAvailability(
  username: string,
  currentUsername?: string | null
): { status: UsernameStatus } {
  const [status, setStatus] = useState<UsernameStatus>('idle');

  useEffect(() => {
    const trimmed = username.trim();

    if (!trimmed) {
      setStatus('idle');
      return;
    }

    if (!isValidUsername(trimmed)) {
      setStatus('invalid');
      return;
    }

    if (currentUsername && trimmed === currentUsername) {
      setStatus('unchanged');
      return;
    }

    if (!isSupabaseConfigured) {
      setStatus('idle');
      return;
    }

    setStatus('checking');
    let cancelled = false;

    const timer = window.setTimeout(() => {
      void checkUsernameAvailable(trimmed)
        .then((available) => {
          if (!cancelled) {
            setStatus(available ? 'available' : 'taken');
          }
        })
        .catch(() => {
          if (!cancelled) {
            setStatus('error');
          }
        });
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, currentUsername]);

  return { status };
}
