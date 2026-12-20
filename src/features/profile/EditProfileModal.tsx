import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ResponsiveModal } from '../../components/ui/ResponsiveModal';
import { UsernameStatusText } from '../../components/ui/UsernameStatusText';
import { useAuth } from '../../hooks/useAuth';
import { useUsernameAvailability } from '../../hooks/useUsernameAvailability';
import {
  checkUsernameAvailable,
  isValidUsername,
  updateProfile,
} from '../../lib/auth';

const BIO_MAX = 160;
const DISPLAY_NAME_MAX = 40;

interface EditProfileModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function EditProfileModal({
  open,
  onClose,
  onSaved,
}: EditProfileModalProps) {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open && profile) {
      setDisplayName(profile.display_name ?? '');
      setUsername(profile.username);
      setBio(profile.bio ?? '');
      setErrorMessage(null);
    }
  }, [open, profile]);

  const { status: usernameStatus } = useUsernameAvailability(
    open ? username : '',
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
    onSuccess: async (updated) => {
      const previousUsername = profile?.username;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['profile', user?.id] }),
        queryClient.invalidateQueries({
          queryKey: ['profileByUsername', updated.username],
        }),
        previousUsername
          ? queryClient.invalidateQueries({
              queryKey: ['profileByUsername', previousUsername],
            })
          : Promise.resolve(),
      ]);

      onClose();
      onSaved('Profile updated');

      if (previousUsername && updated.username !== previousUsername) {
        navigate(`/u/${updated.username}`, { replace: true });
      }
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Failed to save profile.';
      if (
        msg.toLowerCase().includes('unique') ||
        msg.toLowerCase().includes('duplicate')
      ) {
        setErrorMessage('That username was just taken, try another.');
      } else {
        setErrorMessage(msg);
      }
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    mutation.mutate();
  };

  return (
    <ResponsiveModal open={open} onClose={onClose} title="Edit profile">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-btn border border-pink bg-surface-2 px-3 py-2.5 text-sm text-pink"
          >
            {errorMessage}
          </div>
        ) : null}

        <Input
          label="Display name"
          type="text"
          name="displayName"
          maxLength={DISPLAY_NAME_MAX}
          placeholder="Your name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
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
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
          />
          <UsernameStatusText status={usernameStatus} />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="edit-profile-bio" className="text-sm font-medium text-text">
              Bio
            </label>
            <span className="text-xs text-muted">
              {bio.length}/{BIO_MAX}
            </span>
          </div>
          <textarea
            id="edit-profile-bio"
            name="bio"
            rows={3}
            maxLength={BIO_MAX}
            placeholder="A short note about what you like to watch"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-btn border border-border bg-surface-2 px-3 py-2.5 text-base text-text placeholder:text-muted transition-colors duration-150 ease-out focus:border-teal"
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-border pt-4">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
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
    </ResponsiveModal>
  );
}
