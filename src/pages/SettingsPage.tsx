import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { UsernameStatusText } from '../components/ui/UsernameStatusText';
import { useAuth } from '../hooks/useAuth';
import { useUsernameAvailability } from '../hooks/useUsernameAvailability';
import {
  checkUsernameAvailable,
  isValidUsername,
  updateProfile,
} from '../lib/auth';

const BIO_MAX = 160;
const DISPLAY_NAME_MAX = 40;

export function SettingsPage() {
  const { user, profile, isLoading, signOut } = useAuth();
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name ?? '');
      setUsername(profile.username);
      setBio(profile.bio ?? '');
    }
  }, [profile]);

  const { status: usernameStatus } = useUsernameAvailability(
    username,
    profile?.username
  );

  const mutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        throw new Error('You must be signed in to update your profile.');
      }

      const cleanUsername = username.trim();
      if (!isValidUsername(cleanUsername)) {
        throw new Error(
          'Username must be 3–20 lowercase letters, numbers, or underscores.'
        );
      }

      if (profile && cleanUsername !== profile.username) {
        const available = await checkUsernameAvailable(cleanUsername);
        if (!available) {
          throw new Error('That username is already taken.');
        }
      }

      return updateProfile(user.id, {
        username: cleanUsername,
        display_name: displayName.trim() || null,
        bio: bio.trim() || null,
      });
    },
    onSuccess: async () => {
      setErrorMessage(null);
      setSavedSuccess(true);
      await queryClient.invalidateQueries({ queryKey: ['profile', user?.id] });
    },
    onError: (err) => {
      setSavedSuccess(false);
      const msg = err instanceof Error ? err.message : 'Failed to save profile.';
      if (msg.toLowerCase().includes('unique') || msg.toLowerCase().includes('duplicate')) {
        setErrorMessage('That username was just taken, try another.');
      } else {
        setErrorMessage(msg);
      }
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSavedSuccess(false);
    mutation.mutate();
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-xl font-bold text-text md:text-2xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Update your profile details and manage your session.
        </p>
      </div>

      <section
        aria-label="Edit profile"
        className="max-w-xl rounded-card border border-border bg-surface p-6"
      >
        <h2 className="font-display text-lg font-medium text-text">Profile</h2>
        <p className="mt-1 text-sm text-muted">
          How others see you across feeds, reviews, and lists.
        </p>

        {isLoading ? (
          <div className="mt-6 space-y-4">
            <Skeleton className="h-11 w-full rounded-btn" />
            <Skeleton className="h-11 w-full rounded-btn" />
            <Skeleton className="h-24 w-full rounded-btn" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {errorMessage ? (
              <div
                role="alert"
                className="rounded-btn border border-pink bg-surface-2 px-3 py-2.5 text-sm text-pink"
              >
                {errorMessage}
              </div>
            ) : null}

            {savedSuccess ? (
              <div
                role="status"
                className="flex items-center gap-2 rounded-btn border border-teal bg-surface-2 px-3 py-2.5 text-sm text-teal"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Profile updated.</span>
              </div>
            ) : null}

            <Input
              label="Display name"
              type="text"
              name="displayName"
              maxLength={DISPLAY_NAME_MAX}
              placeholder="Your name"
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                setSavedSuccess(false);
              }}
            />

            <div className="space-y-1.5">
              <Input
                label="Username"
                type="text"
                name="username"
                autoCapitalize="none"
                spellCheck={false}
                prefix="@"
                maxLength={20}
                required
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.toLowerCase());
                  setSavedSuccess(false);
                }}
              />
              <UsernameStatusText status={usernameStatus} />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="profile-bio" className="text-sm font-medium text-text">
                  Bio
                </label>
                <span className="text-xs text-muted">
                  {bio.length}/{BIO_MAX}
                </span>
              </div>
              <textarea
                id="profile-bio"
                name="bio"
                rows={3}
                maxLength={BIO_MAX}
                placeholder="A short note about what you like to watch"
                value={bio}
                onChange={(e) => {
                  setBio(e.target.value);
                  setSavedSuccess(false);
                }}
                className="w-full rounded-btn border border-border bg-surface-2 px-3 py-2.5 text-base text-text placeholder:text-muted transition-colors duration-150 ease-out focus:border-teal"
              />
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                isLoading={mutation.isPending}
                disabled={
                  usernameStatus === 'invalid' ||
                  usernameStatus === 'taken' ||
                  usernameStatus === 'checking'
                }
              >
                Save changes
              </Button>
            </div>
          </form>
        )}
      </section>

      <section
        aria-label="Account session"
        className="max-w-xl rounded-card border border-border bg-surface p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-lg font-medium text-text">Account</h2>
          <p className="mt-1 text-sm text-muted">
            Signed in as <span className="text-text">{user?.email ?? 'Unknown'}</span>
          </p>
        </div>

        <div className="border-t border-border pt-4">
          <Button variant="secondary" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </section>
    </div>
  );
}
