import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Plus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { ResponsiveModal } from '../../components/ui/ResponsiveModal';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../hooks/useAuth';
import {
  diffListSelection,
  LIST_SUGGESTIONS,
  validateListName,
} from '../../lib/lists';
import type { TitleInsert } from '../../lib/titleMapper';
import { useEnsureTitle } from '../discovery/hooks';
import {
  addCollectionItem,
  createCollection,
  removeCollectionItem,
} from './api';
import { useListsContaining, useMyCollections } from './hooks';

interface StagedNewList {
  tempId: string;
  name: string;
}

interface AddToListModalProps {
  open: boolean;
  onClose: () => void;
  titleInput: TitleInsert;
  localTitleId?: number;
  onSuccessToast: (message: string) => void;
}

function formatNameList(names: string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

export function AddToListModal({
  open,
  onClose,
  titleInput,
  localTitleId,
  onSuccessToast,
}: AddToListModalProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [newName, setNewName] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [stagedLists, setStagedLists] = useState<StagedNewList[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Track completed operations across retries so succeeded writes are not repeated
  const createdIdsRef = useRef<Map<string, string>>(new Map());
  const addedIdsRef = useRef<Set<string>>(new Set());
  const removedIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  const collectionsQuery = useMyCollections(titleInput.type);
  const containingQuery = useListsContaining(localTitleId);
  const ensureTitleMutation = useEnsureTitle();

  // Reset modal state when opened/closed
  useEffect(() => {
    if (!open) {
      initializedRef.current = false;
      setNewName('');
      setInlineError(null);
      setStagedLists([]);
      setSelectedIds(new Set());
      setSaveError(null);
      setIsSaving(false);
      createdIdsRef.current = new Map();
      addedIdsRef.current = new Set();
      removedIdsRef.current = new Set();
      return;
    }
  }, [open]);

  // Initialize selectedIds once containingQuery has data (or when no localTitleId yet)
  useEffect(() => {
    if (!open || initializedRef.current) return;
    if (localTitleId && containingQuery.isLoading) return;

    initializedRef.current = true;
    setSelectedIds(new Set(containingQuery.collectionIds));
  }, [open, localTitleId, containingQuery.isLoading, containingQuery.collectionIds]);

  const collections = collectionsQuery.data ?? [];
  const suggestions = LIST_SUGGESTIONS[titleInput.type];

  const existingAndStagedNames = useMemo(
    () => [
      ...collections.map((c) => c.name),
      ...stagedLists.map((s) => s.name),
    ],
    [collections, stagedLists]
  );

  const stageNewList = (rawName: string) => {
    setInlineError(null);
    const validation = validateListName(rawName, existingAndStagedNames);
    if (!validation.valid) {
      setInlineError(validation.error ?? 'Invalid list name.');
      return;
    }

    const tempId = `staged:${Date.now()}:${stagedLists.length}`;
    setStagedLists((prev) => [...prev, { tempId, name: validation.trimmed }]);
    setSelectedIds((prev) => new Set(prev).add(tempId));
    setNewName('');
  };

  const handleStageSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    stageNewList(newName);
  };

  const toggleSelection = (id: string) => {
    if (isSaving) return;
    setSaveError(null);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleConfirm = async () => {
    if (isSaving) return;
    if (!user) {
      setSaveError('You must be signed in to update lists.');
      return;
    }

    const initialIds = containingQuery.collectionIds;
    const { toAdd, toRemove } = diffListSelection(initialIds, selectedIds);

    if (toAdd.length === 0 && toRemove.length === 0) {
      onClose();
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    try {
      // 1 & 2. Guarantee local title id before any list writes
      const titleRow = localTitleId
        ? { id: localTitleId }
        : await ensureTitleMutation.mutateAsync(titleInput);
      const resolvedTitleId = titleRow.id;

      const nameById = new Map<string, string>();
      for (const c of collections) {
        nameById.set(c.id, c.name);
      }
      for (const s of stagedLists) {
        nameById.set(s.tempId, s.name);
      }

      // 3. Create staged new lists that are still selected
      const selectedStaged = stagedLists.filter((s) => selectedIds.has(s.tempId));
      for (const staged of selectedStaged) {
        if (!createdIdsRef.current.has(staged.tempId)) {
          try {
            const created = await createCollection({
              userId: user.id,
              name: staged.name,
              type: titleInput.type,
            });
            createdIdsRef.current.set(staged.tempId, created.id);
          } catch (err) {
            const reason = err instanceof Error ? err.message : 'Unknown error';
            throw new Error(`Failed to create "${staged.name}": ${reason}`);
          }
        }
      }

      const addedNames: string[] = [];
      const removedNames: string[] = [];
      const affectedCollectionIds = new Set<string>();

      // 4a. Add title to selected lists
      for (const id of toAdd) {
        const listName = nameById.get(id) ?? 'list';
        const realCollectionId = id.startsWith('staged:')
          ? createdIdsRef.current.get(id)
          : id;

        if (!realCollectionId) {
          throw new Error(`Failed on "${listName}": list could not be created.`);
        }

        if (!addedIdsRef.current.has(realCollectionId)) {
          try {
            await addCollectionItem({
              collectionId: realCollectionId,
              titleId: resolvedTitleId,
            });
            addedIdsRef.current.add(realCollectionId);
          } catch (err) {
            const reason = err instanceof Error ? err.message : 'Unknown error';
            throw new Error(`Failed on "${listName}": ${reason}`);
          }
        }

        addedNames.push(listName);
        affectedCollectionIds.add(realCollectionId);
      }

      // 4b. Remove title from deselected existing lists
      for (const id of toRemove) {
        if (id.startsWith('staged:')) continue;
        const listName = nameById.get(id) ?? 'list';

        if (!removedIdsRef.current.has(id)) {
          try {
            await removeCollectionItem({
              collectionId: id,
              titleId: resolvedTitleId,
            });
            removedIdsRef.current.add(id);
          } catch (err) {
            const reason = err instanceof Error ? err.message : 'Unknown error';
            throw new Error(`Failed on "${listName}": ${reason}`);
          }
        }

        removedNames.push(listName);
        affectedCollectionIds.add(id);
      }

      // 7. Refetch affected queries (do not trust local state)
      await Promise.all([
        queryClient.refetchQueries({
          queryKey: ['listsContaining', user.id, resolvedTitleId],
        }),
        queryClient.refetchQueries({
          queryKey: ['collections', user.id, titleInput.type],
        }),
        ...Array.from(affectedCollectionIds).flatMap((colId) => [
          queryClient.refetchQueries({ queryKey: ['collectionItems', colId] }),
          queryClient.refetchQueries({ queryKey: ['collectionRecent', colId] }),
        ]),
      ]);

      // 6. Close and show descriptive success toast
      onClose();
      if (addedNames.length > 0 && removedNames.length === 0) {
        onSuccessToast(`Added to ${formatNameList(addedNames)}`);
      } else if (removedNames.length > 0 && addedNames.length === 0) {
        onSuccessToast(`Removed from ${formatNameList(removedNames)}`);
      } else {
        onSuccessToast(
          `Added to ${formatNameList(addedNames)}; removed from ${formatNameList(removedNames)}`
        );
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Failed to update lists.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={isSaving ? () => {} : onClose}
      title={`Add ${titleInput.name} to list`}
    >
      <div className="space-y-5">
        {saveError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-btn border border-pink bg-surface-2 px-3 py-2.5 text-sm text-pink"
          >
            <span>{saveError}</span>
            <Button
              variant="secondary"
              onClick={() => void handleConfirm()}
              disabled={isSaving}
            >
              Retry
            </Button>
          </div>
        ) : null}

        {/* Stage a new list */}
        <form onSubmit={handleStageSubmit} className="space-y-2" noValidate>
          <label htmlFor="inline-new-list" className="text-sm font-medium text-text">
            New {titleInput.type === 'movie' ? 'movie' : 'series'} list
          </label>
          <div className="flex gap-2">
            <input
              id="inline-new-list"
              type="text"
              maxLength={40}
              placeholder="List name..."
              disabled={isSaving}
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setInlineError(null);
              }}
              className="h-11 flex-1 rounded-btn border border-border bg-surface-2 px-3 text-base text-text placeholder:text-muted focus:border-teal"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={isSaving || !newName.trim()}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </Button>
          </div>
          {inlineError ? (
            <p className="text-xs text-pink" role="alert">
              {inlineError}
            </p>
          ) : null}
        </form>

        {/* Lists */}
        <div className="border-t border-border pt-4">
          {collectionsQuery.isLoading ||
          (Boolean(localTitleId) && containingQuery.isLoading) ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full rounded-btn" />
              <Skeleton className="h-12 w-full rounded-btn" />
            </div>
          ) : collections.length === 0 && stagedLists.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-muted">
                You have no {titleInput.type === 'movie' ? 'movie' : 'series'} lists yet. Quick-start with one:
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={isSaving}
                    onClick={() => stageNewList(suggestion)}
                    className="min-h-[36px] rounded-full border border-border bg-surface-2 px-3.5 text-xs font-medium text-text transition-colors duration-150 ease-out hover:border-teal hover:text-teal disabled:opacity-50"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-card border border-border bg-surface">
              {stagedLists.map((staged) => {
                const checked = selectedIds.has(staged.tempId);
                return (
                  <li key={staged.tempId}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      disabled={isSaving}
                      onClick={() => toggleSelection(staged.tempId)}
                      className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-150 ease-out hover:bg-surface-2 disabled:opacity-60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-btn border ${
                            checked
                              ? 'border-teal bg-teal text-bg'
                              : 'border-border bg-surface-2'
                          }`}
                        >
                          {checked ? <Check className="h-3.5 w-3.5" /> : null}
                        </span>
                        <span className="truncate text-sm font-medium text-text">
                          {staged.name}
                        </span>
                      </div>
                      <Chip variant="teal">New</Chip>
                    </button>
                  </li>
                );
              })}

              {collections.map((list) => {
                const checked = selectedIds.has(list.id);
                return (
                  <li key={list.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      disabled={isSaving}
                      onClick={() => toggleSelection(list.id)}
                      className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-150 ease-out hover:bg-surface-2 disabled:opacity-60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-btn border ${
                            checked
                              ? 'border-teal bg-teal text-bg'
                              : 'border-border bg-surface-2'
                          }`}
                        >
                          {checked ? <Check className="h-3.5 w-3.5" /> : null}
                        </span>
                        <span className="truncate text-sm font-medium text-text">
                          {list.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs text-muted">
                        {list.itemCount} {list.itemCount === 1 ? 'title' : 'titles'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            onClick={() => void handleConfirm()}
            isLoading={isSaving}
            loadingLabel="Saving..."
          >
            OK
          </Button>
        </div>
      </div>
    </ResponsiveModal>
  );
}
