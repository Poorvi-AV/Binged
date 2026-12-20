import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { ResponsiveModal } from '../../components/ui/ResponsiveModal';
import { SegmentedTabs, type TabOption } from '../../components/ui/SegmentedTabs';
import { Skeleton } from '../../components/ui/Skeleton';
import type { TitleType } from '../../lib/database.types';
import { planAutoGroups, type AutoGroupMode } from '../../lib/lists';
import {
  useAutoGroup,
  useCollectionItems,
  useMyCollections,
} from './hooks';

const TYPE_OPTIONS: TabOption<TitleType>[] = [
  { value: 'movie', label: 'Movies' },
  { value: 'series', label: 'Series' },
];

const MODE_OPTIONS: TabOption<AutoGroupMode>[] = [
  { value: 'genre', label: 'By genre' },
  { value: 'language', label: 'By language' },
];

interface AutoGroupModalProps {
  open: boolean;
  onClose: () => void;
  initialType: TitleType;
  onComplete: (result: {
    type: TitleType;
    listsCreated: number;
    titlesAdded: number;
  }) => void;
}

export function AutoGroupModal({
  open,
  onClose,
  initialType,
  onComplete,
}: AutoGroupModalProps) {
  const [type, setType] = useState<TitleType>(initialType);
  const [sourceId, setSourceId] = useState<string>('');
  const [mode, setMode] = useState<AutoGroupMode>('genre');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setType(initialType);
      setErrorMsg(null);
    }
  }, [open, initialType]);

  const collectionsQuery = useMyCollections(type);
  const collections = collectionsQuery.data ?? [];

  useEffect(() => {
    if (collections.length > 0 && !collections.some((c) => c.id === sourceId)) {
      setSourceId(collections[0].id);
    } else if (collections.length === 0) {
      setSourceId('');
    }
  }, [collections, sourceId]);

  const itemsQuery = useCollectionItems(sourceId || undefined);
  const autoGroupMutation = useAutoGroup();

  const existingNameSet = useMemo(
    () => new Set(collections.map((c) => c.name.trim().toLowerCase())),
    [collections]
  );

  const plannedGroups = useMemo(() => {
    const items = itemsQuery.data ?? [];
    if (items.length === 0) return [];
    return planAutoGroups(
      items.map((item) => item.title),
      mode
    );
  }, [itemsQuery.data, mode]);

  const handleRun = () => {
    setErrorMsg(null);
    if (plannedGroups.length === 0) {
      setErrorMsg('The selected source list is empty.');
      return;
    }

    autoGroupMutation.mutate(
      {
        type,
        groups: plannedGroups,
        existingCollections: collections,
      },
      {
        onSuccess: (res) => {
          onClose();
          onComplete({
            type,
            listsCreated: res.listsCreated,
            titlesAdded: res.titlesAdded,
          });
        },
        onError: (err) => {
          setErrorMsg(
            err instanceof Error ? err.message : 'Failed to organise lists.'
          );
        },
      }
    );
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title="Organise automatically"
    >
      <div className="space-y-5">
        {errorMsg ? (
          <div
            role="alert"
            className="rounded-btn border border-pink bg-surface-2 px-3 py-2.5 text-sm text-pink"
          >
            {errorMsg}
          </div>
        ) : null}

        {/* 1. Type */}
        <div className="space-y-2">
          <span className="block text-sm font-medium text-text">Type</span>
          <SegmentedTabs
            options={TYPE_OPTIONS}
            value={type}
            onChange={(next) => {
              setType(next);
              setSourceId('');
              setErrorMsg(null);
            }}
            ariaLabel="List type"
          />
        </div>

        {/* 2. Source list */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="autogroup-source" className="text-sm font-medium text-text">
            Source list
          </label>
          {collectionsQuery.isLoading ? (
            <Skeleton className="h-11 w-full rounded-btn" />
          ) : collections.length === 0 ? (
            <p className="text-sm text-muted">
              Create a {type === 'movie' ? 'movie' : 'series'} list with titles first.
            </p>
          ) : (
            <select
              id="autogroup-source"
              value={sourceId}
              onChange={(e) => {
                setSourceId(e.target.value);
                setErrorMsg(null);
              }}
              className="h-11 rounded-btn border border-border bg-surface-2 px-3 text-base text-text focus:border-teal"
            >
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.itemCount})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* 3. Mode */}
        <div className="space-y-2">
          <span className="block text-sm font-medium text-text">Group by</span>
          <SegmentedTabs
            options={MODE_OPTIONS}
            value={mode}
            onChange={setMode}
            ariaLabel="Grouping mode"
          />
        </div>

        {/* 4. Preview */}
        <div className="space-y-2 border-t border-border pt-4">
          <span className="block text-sm font-medium text-text">Preview</span>
          {itemsQuery.isLoading && sourceId ? (
            <Skeleton className="h-24 w-full rounded-btn" />
          ) : !sourceId ? (
            <p className="text-sm text-muted">Select a source list to preview groups.</p>
          ) : plannedGroups.length === 0 ? (
            <p className="text-sm text-muted">
              This list has no titles yet. Add titles before organising.
            </p>
          ) : (
            <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-card border border-border bg-surface-2">
              {plannedGroups.map((group) => {
                const alreadyExists = existingNameSet.has(
                  group.name.trim().toLowerCase()
                );
                return (
                  <li
                    key={group.name}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-medium text-text">{group.name}</span>
                      {alreadyExists ? (
                        <span className="ml-2 text-xs text-teal">
                          Adds to your existing list
                        </span>
                      ) : null}
                    </div>
                    <span className="shrink-0 text-xs text-muted">
                      {group.titleIds.length}{' '}
                      {group.titleIds.length === 1 ? 'title' : 'titles'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-border pt-4">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={autoGroupMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={handleRun}
            isLoading={autoGroupMutation.isPending}
            disabled={plannedGroups.length === 0}
          >
            Create lists
          </Button>
        </div>
      </div>
    </ResponsiveModal>
  );
}
