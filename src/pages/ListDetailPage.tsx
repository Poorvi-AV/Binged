import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ListVideo,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { PosterCard } from '../components/ui/PosterCard';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast, useToast } from '../components/ui/Toast';
import { AddTitlesToListModal } from '../features/lists/AddTitlesToListModal';
import { EditTopPicksModal } from '../features/lists/EditTopPicksModal';
import { getKindBadgeLabel } from '../features/lists/ListShelf';
import { NewListModal } from '../features/lists/NewListModal';
import {
  useAddCollectionItem,
  useCollection,
  useCollectionItems,
  useCollectionTop3,
  useDeleteCollection,
  useMyCollections,
  useRemoveCollectionItem,
  useRenameCollection,
} from '../features/lists/hooks';
import { useMyLogKeys } from '../features/logging/hooks';
import { useAuth } from '../hooks/useAuth';

export function ListDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { message: toastMessage, showToast } = useToast();

  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [topPicksOpen, setTopPicksOpen] = useState(false);
  const [addTitlesOpen, setAddTitlesOpen] = useState(false);
  const [undoItem, setUndoItem] = useState<{
    titleId: number;
    name: string;
  } | null>(null);

  const collectionQuery = useCollection(id);
  const itemsQuery = useCollectionItems(id);
  const top3Query = useCollectionTop3(id);
  const myLogKeys = useMyLogKeys();

  const collection = collectionQuery.data ?? null;
  const isOwner = Boolean(user && collection && user.id === collection.user_id);

  const sameTypeCollections = useMyCollections(collection?.type ?? 'movie');
  const renameMutation = useRenameCollection();
  const deleteMutation = useDeleteCollection();
  const removeMutation = useRemoveCollectionItem();
  const addMutation = useAddCollectionItem();

  const items = itemsQuery.data ?? [];
  const top3 = top3Query.data ?? [];
  const existingTmdbIds = useMemo(
    () => new Set(items.map((item) => item.title.tmdb_id)),
    [items]
  );

  if (collectionQuery.isLoading) {
    return (
      <div className="space-y-6" aria-label="Loading list">
        <Skeleton className="h-10 w-64 rounded-btn" />
        <div className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-5">
          <Skeleton className="aspect-[2/3] w-full rounded-poster" />
          <Skeleton className="aspect-[2/3] w-full rounded-poster" />
          <Skeleton className="aspect-[2/3] w-full rounded-poster" />
        </div>
      </div>
    );
  }

  if (collectionQuery.isError) {
    return (
      <ErrorState
        message={
          collectionQuery.error instanceof Error
            ? collectionQuery.error.message
            : 'Failed to load list.'
        }
        onRetry={() => void collectionQuery.refetch()}
      />
    );
  }

  if (!collection) {
    return (
      <EmptyState
        icon={ListVideo}
        title="List not found"
        description="This list does not exist or may have been deleted."
        action={
          <Link to="/lists">
            <Button variant="secondary">Back to lists</Button>
          </Link>
        }
      />
    );
  }

  const kindBadge = getKindBadgeLabel(collection.kind);
  const hasManualPin = items.some((item) => item.top_pick_rank !== null);
  const existingNames = (sameTypeCollections.data ?? [])
    .filter((c) => c.id !== collection.id)
    .map((c) => c.name);

  const handleRename = (newName: string) => {
    setRenameError(null);
    renameMutation.mutate(
      { collectionId: collection.id, name: newName },
      {
        onSuccess: () => {
          setRenameOpen(false);
          showToast('List renamed');
        },
        onError: (err) => {
          setRenameError(
            err instanceof Error ? err.message : 'Failed to rename list.'
          );
        },
      }
    );
  };

  const handleDelete = () => {
    deleteMutation.mutate(
      { collectionId: collection.id, type: collection.type },
      {
        onSuccess: () => {
          setDeleteOpen(false);
          navigate(`/lists?type=${collection.type}`, { replace: true });
        },
        onError: (err) => {
          setDeleteOpen(false);
          showToast(
            err instanceof Error ? err.message : 'Failed to delete list.'
          );
        },
      }
    );
  };

  const handleRemoveItem = (titleId: number, titleName: string) => {
    removeMutation.mutate(
      { collectionId: collection.id, titleId, type: collection.type },
      {
        onSuccess: () => {
          setUndoItem({ titleId, name: titleName });
        },
        onError: (err) => {
          showToast(
            err instanceof Error ? err.message : 'Failed to remove title.'
          );
        },
      }
    );
  };

  const handleUndoRemove = () => {
    if (!undoItem) return;
    const target = undoItem;
    setUndoItem(null);
    addMutation.mutate(
      {
        collectionId: collection.id,
        titleId: target.titleId,
        type: collection.type,
      },
      {
        onSuccess: () => showToast(`Restored ${target.name}`),
        onError: (err) =>
          showToast(
            err instanceof Error ? err.message : 'Failed to restore title.'
          ),
      }
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl font-bold text-text md:text-2xl">
              {collection.name}
            </h1>
            <Chip variant="teal">
              {collection.type === 'movie' ? 'Movies' : 'Series'}
            </Chip>
            {kindBadge ? <Chip>{kindBadge}</Chip> : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span>
              {items.length} {items.length === 1 ? 'title' : 'titles'}
            </span>
            <span>·</span>
            <span>
              by{' '}
              <Link
                to={`/u/${collection.owner.username}`}
                className="font-medium text-text hover:text-teal"
              >
                @{collection.owner.username}
              </Link>
            </span>
          </div>
        </div>

        {isOwner ? (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setAddTitlesOpen(true)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add titles
            </Button>

            <div className="relative">
              <Button
                variant="ghost"
                aria-label="List options"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="px-2.5"
              >
                <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
              </Button>

              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-12 z-20 w-44 rounded-card border border-border bg-surface p-1.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setRenameError(null);
                      setRenameOpen(true);
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2 rounded-btn px-3 text-sm text-text hover:bg-surface-2"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    Rename
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setDeleteOpen(true);
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2 rounded-btn px-3 text-sm text-pink hover:bg-surface-2"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </header>

      {/* Top picks section */}
      {items.length > 0 && top3.length > 0 ? (
        <section aria-label="Top picks" className="space-y-4">
          <SectionHeader
            title="Top picks"
            subtitle={
              hasManualPin ? 'Pinned by you' : 'Picked from your ratings'
            }
            action={
              isOwner ? (
                <Button
                  variant="secondary"
                  onClick={() => setTopPicksOpen(true)}
                >
                  Edit top picks
                </Button>
              ) : null
            }
          />

          <div className="grid grid-cols-3 gap-4 max-w-2xl">
            {top3.map((entry, idx) => {
              const key = `${entry.title.type}:${entry.title.tmdb_id}`;
              return (
                <div key={entry.title.id} className="relative">
                  <span
                    aria-label={`Rank ${idx + 1}`}
                    className="absolute -left-2 -top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-pink font-display text-sm font-bold text-bg"
                  >
                    {idx + 1}
                  </span>
                  <PosterCard
                    tmdbId={entry.title.tmdb_id}
                    type={entry.title.type}
                    title={entry.title.name}
                    posterPath={entry.title.poster_path}
                    releaseYear={entry.title.release_year}
                    watched={myLogKeys.has(key)}
                    userRating={myLogKeys.get(key) ?? entry.rating}
                  />
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* All titles */}
      <section aria-label="All titles" className="space-y-4 border-t border-border pt-6">
        <SectionHeader title="All titles" />

        {itemsQuery.isLoading ? (
          <div className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[2/3] w-full rounded-poster" />
            ))}
          </div>
        ) : itemsQuery.isError ? (
          <ErrorState
            message={
              itemsQuery.error instanceof Error
                ? itemsQuery.error.message
                : 'Failed to load list items.'
            }
            onRetry={() => void itemsQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={ListVideo}
            title="Nothing here yet"
            description={
              isOwner
                ? `Add ${collection.type === 'movie' ? 'movies' : 'series'} to start building this list.`
                : 'This list has no titles yet.'
            }
            action={
              isOwner ? (
                <Button
                  variant="secondary"
                  onClick={() => setAddTitlesOpen(true)}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add titles
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-5">
            {items.map((item) => {
              const key = `${item.title.type}:${item.title.tmdb_id}`;
              return (
                <div key={item.title_id} className="group/item relative">
                  <PosterCard
                    tmdbId={item.title.tmdb_id}
                    type={item.title.type}
                    title={item.title.name}
                    posterPath={item.title.poster_path}
                    releaseYear={item.title.release_year}
                    watched={myLogKeys.has(key)}
                    userRating={myLogKeys.get(key)}
                  />
                  {isOwner ? (
                    <button
                      type="button"
                      aria-label={`Remove ${item.title.name} from list`}
                      onClick={() =>
                        handleRemoveItem(item.title_id, item.title.name)
                      }
                      className="absolute bottom-14 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-bg/90 text-text opacity-100 transition-opacity duration-150 ease-out hover:border-pink hover:text-pink md:opacity-0 md:group-hover/item:opacity-100 focus-visible:opacity-100"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {isOwner ? (
        <>
          <NewListModal
            open={renameOpen}
            onClose={() => setRenameOpen(false)}
            title="Rename list"
            submitLabel="Save"
            initialName={collection.name}
            existingNames={existingNames}
            isLoading={renameMutation.isPending}
            serverError={renameError}
            onSubmit={handleRename}
          />

          <ConfirmDialog
            open={deleteOpen}
            onClose={() => setDeleteOpen(false)}
            onConfirm={handleDelete}
            title="Delete list?"
            description="Delete this list? The titles themselves stay in your history."
            confirmLabel="Delete"
            isLoading={deleteMutation.isPending}
          />

          <EditTopPicksModal
            open={topPicksOpen}
            onClose={() => setTopPicksOpen(false)}
            collectionId={collection.id}
            items={items}
            onSaved={(msg) => showToast(msg)}
          />

          <AddTitlesToListModal
            open={addTitlesOpen}
            onClose={() => setAddTitlesOpen(false)}
            collectionId={collection.id}
            type={collection.type}
            existingTmdbIds={existingTmdbIds}
            onErrorToast={(msg) => showToast(msg)}
          />
        </>
      ) : null}

      {undoItem ? (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-btn border border-border bg-surface px-4 py-2.5 text-sm font-medium text-text md:bottom-6"
        >
          <span>Removed {undoItem.name}</span>
          <button
            type="button"
            onClick={handleUndoRemove}
            className="text-teal hover:underline"
          >
            Undo
          </button>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setUndoItem(null)}
            className="text-muted hover:text-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <Toast message={toastMessage} />
      )}
    </div>
  );
}
