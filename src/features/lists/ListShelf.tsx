import { Link } from 'react-router-dom';
import { Film } from 'lucide-react';
import { Chip } from '../../components/ui/Chip';
import { Skeleton } from '../../components/ui/Skeleton';
import type { CollectionKind } from '../../lib/database.types';
import { tmdbImage } from '../../lib/tmdb';
import { useCollectionRecent } from './hooks';

interface ListShelfProps {
  collectionId: string;
  name: string;
  kind: CollectionKind;
  itemCount?: number;
}

export function getKindBadgeLabel(kind: CollectionKind): string | null {
  if (kind === 'auto_genre') return 'By genre';
  if (kind === 'auto_language') return 'By language';
  return null;
}

export function ListShelf({
  collectionId,
  name,
  kind,
  itemCount,
}: ListShelfProps) {
  const recentQuery = useCollectionRecent(collectionId);
  const badge = getKindBadgeLabel(kind);
  const items = recentQuery.data ?? [];

  return (
    <Link
      to={`/lists/${collectionId}`}
      className="group flex flex-col justify-between rounded-card border border-border bg-surface p-4 transition-colors duration-150 ease-out hover:border-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
    >
      <div className="space-y-3">
        {/* Preview strip: only as many posters as the list has, or a single dashed Empty tile */}
        <div className="grid grid-cols-3 gap-2">
          {recentQuery.isLoading ? (
            <>
              <Skeleton className="aspect-[2/3] w-full rounded-poster" />
              <Skeleton className="aspect-[2/3] w-full rounded-poster" />
              <Skeleton className="aspect-[2/3] w-full rounded-poster" />
            </>
          ) : items.length === 0 ? (
            <div className="flex aspect-[2/3] w-full items-center justify-center rounded-poster border border-dashed border-border bg-surface-2/40 text-xs text-muted">
              Empty
            </div>
          ) : (
            items.slice(0, 3).map((title) => {
              const posterUrl = tmdbImage(title.poster_path, 'w185');
              return (
                <div
                  key={title.id}
                  className="aspect-[2/3] w-full overflow-hidden rounded-poster border border-border bg-surface-2"
                >
                  {posterUrl ? (
                    <img
                      src={posterUrl}
                      alt={title.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-1 text-center text-xs text-muted">
                      <Film className="h-4 w-4" aria-hidden="true" />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-1 font-display text-base font-bold text-text group-hover:text-teal transition-colors duration-150 ease-out">
            {name}
          </h3>
          {badge ? <Chip className="shrink-0">{badge}</Chip> : null}
        </div>
      </div>

      {typeof itemCount === 'number' ? (
        <p className="mt-2 text-xs text-muted">
          {itemCount} {itemCount === 1 ? 'title' : 'titles'}
        </p>
      ) : null}
    </Link>
  );
}
