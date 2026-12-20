import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ListVideo, Plus, Sparkles } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { SegmentedTabs, type TabOption } from '../components/ui/SegmentedTabs';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast, useToast } from '../components/ui/Toast';
import { AutoGroupModal } from '../features/lists/AutoGroupModal';
import { ListShelf } from '../features/lists/ListShelf';
import { NewListModal } from '../features/lists/NewListModal';
import {
  useCreateCollection,
  useMyCollections,
} from '../features/lists/hooks';
import type { TitleType } from '../lib/database.types';
import { LIST_SUGGESTIONS } from '../lib/lists';

const TYPE_TABS: TabOption<TitleType>[] = [
  { value: 'movie', label: 'Movies' },
  { value: 'series', label: 'Series' },
];

function ListsGridSkeleton() {
  return (
    <div
      aria-label="Loading lists"
      className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4"
    >
      {Array.from({ length: 4 }).map((_, index) => (
        <Skeleton key={index} className="h-56 w-full" />
      ))}
    </div>
  );
}

export function ListsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeType: TitleType =
    searchParams.get('type') === 'series' ? 'series' : 'movie';

  const [newListOpen, setNewListOpen] = useState(false);
  const [autoGroupOpen, setAutoGroupOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const { message: toastMessage, showToast } = useToast();

  const collectionsQuery = useMyCollections(activeType);
  const createMutation = useCreateCollection();

  const handleTabChange = (nextType: TitleType) => {
    const next = new URLSearchParams(searchParams);
    next.set('type', nextType);
    setSearchParams(next, { replace: true });
  };

  const collections = collectionsQuery.data ?? [];
  const existingNames = collections.map((c) => c.name);
  const suggestions = LIST_SUGGESTIONS[activeType];

  const handleCreateList = (name: string) => {
    setCreateError(null);
    createMutation.mutate(
      { name, type: activeType },
      {
        onSuccess: (created) => {
          setNewListOpen(false);
          showToast(`Created "${created.name}"`);
        },
        onError: (err) => {
          setCreateError(
            err instanceof Error ? err.message : 'Failed to create list.'
          );
        },
      }
    );
  };

  const handleQuickCreate = (suggestion: string) => {
    createMutation.mutate(
      { name: suggestion, type: activeType },
      {
        onSuccess: (created) => {
          showToast(`Created "${created.name}"`);
        },
        onError: (err) => {
          showToast(
            err instanceof Error ? err.message : 'Failed to create list.'
          );
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-text md:text-2xl">
            Watchlists
          </h1>
          <p className="mt-1 text-sm text-muted">
            Separate themed lists for movies and series.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            onClick={() => setAutoGroupOpen(true)}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Organise automatically
          </Button>
          <Button
            onClick={() => {
              setCreateError(null);
              setNewListOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New list
          </Button>
        </div>
      </div>

      <div>
        <SegmentedTabs
          options={TYPE_TABS}
          value={activeType}
          onChange={handleTabChange}
          ariaLabel="Watchlist type"
        />
      </div>

      {collectionsQuery.isLoading ? (
        <ListsGridSkeleton />
      ) : collectionsQuery.isError ? (
        <ErrorState
          message={
            collectionsQuery.error instanceof Error
              ? collectionsQuery.error.message
              : 'Failed to load lists.'
          }
          onRetry={() => void collectionsQuery.refetch()}
        />
      ) : collections.length === 0 ? (
        <EmptyState
          icon={ListVideo}
          title={`No ${activeType === 'movie' ? 'movie' : 'series'} lists yet`}
          description="Create a custom list or start with one of these:"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={createMutation.isPending}
                  onClick={() => handleQuickCreate(suggestion)}
                  className="min-h-[40px] rounded-full border border-border bg-surface-2 px-4 text-sm font-medium text-text transition-colors duration-150 ease-out hover:border-teal hover:text-teal disabled:opacity-50"
                >
                  + {suggestion}
                </button>
              ))}
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {collections.map((list) => (
            <ListShelf
              key={list.id}
              collectionId={list.id}
              name={list.name}
              kind={list.kind}
              itemCount={list.itemCount}
            />
          ))}
        </div>
      )}

      <NewListModal
        open={newListOpen}
        onClose={() => setNewListOpen(false)}
        title={`New ${activeType === 'movie' ? 'movie' : 'series'} list`}
        submitLabel="Create"
        type={activeType}
        existingNames={existingNames}
        isLoading={createMutation.isPending}
        serverError={createError}
        onSubmit={handleCreateList}
      />

      <AutoGroupModal
        open={autoGroupOpen}
        onClose={() => setAutoGroupOpen(false)}
        initialType={activeType}
        onComplete={(result) => {
          handleTabChange(result.type);
          showToast(
            `Created ${result.listsCreated} ${
              result.listsCreated === 1 ? 'list' : 'lists'
            } and added ${result.titlesAdded} ${
              result.titlesAdded === 1 ? 'title' : 'titles'
            }`
          );
        }}
      />

      <Toast message={toastMessage} />
    </div>
  );
}
