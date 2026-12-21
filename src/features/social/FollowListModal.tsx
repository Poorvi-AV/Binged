import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { ResponsiveModal } from '../../components/ui/ResponsiveModal';
import { Skeleton } from '../../components/ui/Skeleton';
import { FollowButton } from './FollowButton';
import { useFollowersList, useFollowingList } from './hooks';

interface FollowListModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  mode: 'followers' | 'following';
  onErrorToast?: (message: string) => void;
}

export function FollowListModal({
  open,
  onClose,
  userId,
  mode,
  onErrorToast,
}: FollowListModalProps) {
  const followersQuery = useFollowersList(userId, open && mode === 'followers');
  const followingQuery = useFollowingList(userId, open && mode === 'following');
  const activeQuery = mode === 'followers' ? followersQuery : followingQuery;

  const profiles = activeQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const title = mode === 'followers' ? 'Followers' : 'Following';

  return (
    <ResponsiveModal open={open} onClose={onClose} title={title}>
      {activeQuery.isLoading ? (
        <div className="space-y-3" aria-label={`Loading ${title.toLowerCase()}`}>
          <Skeleton className="h-14 w-full rounded-btn" />
          <Skeleton className="h-14 w-full rounded-btn" />
          <Skeleton className="h-14 w-full rounded-btn" />
        </div>
      ) : activeQuery.isError ? (
        <ErrorState
          message={
            activeQuery.error instanceof Error
              ? activeQuery.error.message
              : `Failed to load ${title.toLowerCase()}.`
          }
          onRetry={() => void activeQuery.refetch()}
        />
      ) : profiles.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">
          {mode === 'followers'
            ? 'No followers yet.'
            : 'Not following anyone yet.'}
        </p>
      ) : (
        <div className="space-y-4">
          <ul className="divide-y divide-border rounded-card border border-border bg-surface-2">
            {profiles.map((person) => {
              const displayName = person.display_name || person.username;
              const initial = displayName.charAt(0).toUpperCase();

              return (
                <li
                  key={person.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-3"
                >
                  <Link
                    to={`/u/${person.username}`}
                    onClick={onClose}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-btn hover:text-teal"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface font-display text-sm font-bold text-text"
                    >
                      {initial}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text">
                        {displayName}
                      </p>
                      <p className="truncate text-xs text-muted">
                        @{person.username}
                      </p>
                    </div>
                  </Link>

                  <FollowButton
                    profileId={person.id}
                    username={person.username}
                    onErrorToast={onErrorToast}
                  />
                </li>
              );
            })}
          </ul>

          {activeQuery.hasNextPage ? (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                isLoading={activeQuery.isFetchingNextPage}
                onClick={() => void activeQuery.fetchNextPage()}
              >
                Load more
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </ResponsiveModal>
  );
}
