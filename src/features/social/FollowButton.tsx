import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../hooks/useAuth';
import { useFollow, useFollowState, useUnfollow } from './hooks';

interface FollowButtonProps {
  profileId: string;
  username?: string;
  onErrorToast?: (message: string) => void;
}

export function FollowButton({
  profileId,
  username,
  onErrorToast,
}: FollowButtonProps) {
  const { user } = useAuth();
  const [hoveredOrFocused, setHoveredOrFocused] = useState(false);

  const followStateQuery = useFollowState(profileId);
  const followMutation = useFollow();
  const unfollowMutation = useUnfollow();

  if (!user || user.id === profileId) {
    return null;
  }

  const isFollowing = Boolean(followStateQuery.data);
  const isBusy =
    followStateQuery.isLoading ||
    followMutation.isPending ||
    unfollowMutation.isPending;

  const handleClick = () => {
    if (isBusy) return;

    if (isFollowing) {
      unfollowMutation.mutate(profileId, {
        onError: (err) => {
          onErrorToast?.(
            err instanceof Error ? err.message : 'Could not unfollow user.'
          );
        },
      });
    } else {
      followMutation.mutate(profileId, {
        onError: (err) => {
          onErrorToast?.(
            err instanceof Error ? err.message : 'Could not follow user.'
          );
        },
      });
    }
  };

  const label = isFollowing
    ? hoveredOrFocused
      ? 'Unfollow'
      : 'Following'
    : 'Follow';

  const ariaLabel = username
    ? `${isFollowing ? 'Unfollow' : 'Follow'} @${username}`
    : label;

  return (
    <Button
      variant={isFollowing ? 'secondary' : 'primary'}
      disabled={followStateQuery.isLoading}
      isLoading={followMutation.isPending || unfollowMutation.isPending}
      loadingLabel={isFollowing ? 'Unfollowing...' : 'Following...'}
      aria-label={ariaLabel}
      onClick={handleClick}
      onMouseEnter={() => setHoveredOrFocused(true)}
      onMouseLeave={() => setHoveredOrFocused(false)}
      onFocus={() => setHoveredOrFocused(true)}
      onBlur={() => setHoveredOrFocused(false)}
      className={
        isFollowing && hoveredOrFocused ? 'border-pink text-pink' : ''
      }
    >
      {label}
    </Button>
  );
}
