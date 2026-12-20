import { useState, type FormEvent } from 'react';
import { Check, Plus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ResponsiveModal } from '../../components/ui/ResponsiveModal';
import { Skeleton } from '../../components/ui/Skeleton';
import { LIST_SUGGESTIONS, validateListName } from '../../lib/lists';
import type { TitleInsert } from '../../lib/titleMapper';
import { useEnsureTitle } from '../discovery/hooks';
import {
  useAddCollectionItem,
  useCreateCollection,
  useListsContaining,
  useMyCollections,
  useRemoveCollectionItem,
} from './hooks';

interface AddToListModalProps {
  open: boolean;
  onClose: () => void;
  titleInput: TitleInsert;
  localTitleId?: number;
  onErrorToast: (message: string) => void;
}

export function AddToListModal({
  open,
  onClose,
  titleInput,
  localTitleId,
  onErrorToast,
}: AddToListModalProps) {
  const [newName, setNewName] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [ensuredId, setEnsuredId] = useState<number | undefined>(localTitleId);

  const collectionsQuery = useMyCollections(titleInput.type);
  const activeTitleId = ensuredId ?? localTitleId;
  const containingQuery = useListsContaining(activeTitleId);

  const ensureTitleMutation = useEnsureTitle();
  const createMutation = useCreateCollection();
  const addMutation = useAddCollectionItem();
  const removeMutation = useRemoveCollectionItem();

  const resolveTitleId = async (): Promise<number> => {
    if (activeTitleId) return activeTitleId;
    const row = await ensureTitleMutation.mutateAsync(titleInput);
    setEnsuredId(row.id);
    return row.id;
  };

  const handleToggle = async (collectionId: string, isCurrentlyIn: boolean) => {
    setInlineError(null);
    try {
      const titleId = await resolveTitleId();
      if (isCurrentlyIn) {
        await removeMutation.mutateAsync({
          collectionId,
          titleId,
          type: titleInput.type,
        });
      } else {
        await addMutation.mutateAsync({
          collectionId,
          titleId,
          type: titleInput.type,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update list.';
      onErrorToast(msg);
    }
  };

  const createAndAdd = async (rawName: string) => {
    setInlineError(null);
    const existingNames = (collectionsQuery.data ?? []).map((c) => c.name);
    const validation = validateListName(rawName, existingNames);
    if (!validation.valid) {
      setInlineError(validation.error ?? 'Invalid list name.');
      return;
    }

    try {
      const [created, titleId] = await Promise.all([
        createMutation.mutateAsync({
          name: validation.trimmed,
          type: titleInput.type,
        }),
        resolveTitleId(),
      ]);

      await addMutation.mutateAsync({
        collectionId: created.id,
        titleId,
        type: titleInput.type,
      });

      setNewName('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create list.';
      setInlineError(msg);
      onErrorToast(msg);
    }
  };

  const handleInlineSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void createAndAdd(newName);
  };

  const collections = collectionsQuery.data ?? [];
  const suggestions = LIST_SUGGESTIONS[titleInput.type];

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={`Add ${titleInput.name} to list`}
    >
      <div className="space-y-5">
        {/* Inline New List */}
        <form onSubmit={handleInlineSubmit} className="space-y-2" noValidate>
          <label htmlFor="inline-new-list" className="text-sm font-medium text-text">
            New {titleInput.type === 'movie' ? 'movie' : 'series'} list
          </label>
          <div className="flex gap-2">
            <input
              id="inline-new-list"
              type="text"
              maxLength={40}
              placeholder="List name..."
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setInlineError(null);
              }}
              className="h-11 flex-1 rounded-btn border border-border bg-surface-2 px-3 text-base text-text placeholder:text-muted focus:border-teal"
            />
            <Button
              type="submit"
              isLoading={createMutation.isPending}
              disabled={!newName.trim()}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create
            </Button>
          </div>
          {inlineError ? (
            <p className="text-xs text-pink" role="alert">
              {inlineError}
            </p>
          ) : null}
        </form>

        {/* Existing lists */}
        <div className="border-t border-border pt-4">
          {collectionsQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full rounded-btn" />
              <Skeleton className="h-12 w-full rounded-btn" />
            </div>
          ) : collections.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-muted">
                You have no {titleInput.type === 'movie' ? 'movie' : 'series'} lists yet. Quick-start with one:
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={createMutation.isPending}
                    onClick={() => void createAndAdd(suggestion)}
                    className="min-h-[36px] rounded-full border border-border bg-surface-2 px-3.5 text-xs font-medium text-text transition-colors duration-150 ease-out hover:border-teal hover:text-teal disabled:opacity-50"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-card border border-border bg-surface">
              {collections.map((list) => {
                const checked = containingQuery.collectionIds.has(list.id);
                return (
                  <li key={list.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => void handleToggle(list.id, checked)}
                      className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-150 ease-out hover:bg-surface-2"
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
      </div>
    </ResponsiveModal>
  );
}
