import { useEffect, useState } from 'react';
import { Film } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ResponsiveModal } from '../../components/ui/ResponsiveModal';
import { tmdbImage } from '../../lib/tmdb';
import type { CollectionItemWithTitle } from './api';
import { useSetTopPicks } from './hooks';

interface EditTopPicksModalProps {
  open: boolean;
  onClose: () => void;
  collectionId: string;
  items: CollectionItemWithTitle[];
  onSaved: (message: string) => void;
}

export function EditTopPicksModal({
  open,
  onClose,
  collectionId,
  items,
  onSaved,
}: EditTopPicksModalProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const setTopPicksMutation = useSetTopPicks();

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    const pinned = items
      .filter((item) => item.top_pick_rank !== null)
      .sort((a, b) => (a.top_pick_rank ?? 9) - (b.top_pick_rank ?? 9))
      .map((item) => item.title_id);
    setSelectedIds(pinned.slice(0, 3));
  }, [open, items]);

  const toggleTitle = (titleId: number) => {
    setSelectedIds((prev) => {
      if (prev.includes(titleId)) {
        return prev.filter((id) => id !== titleId);
      }
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, titleId];
    });
  };

  const savePicks = (ids: number[], successMessage: string) => {
    setErrorMsg(null);
    setTopPicksMutation.mutate(
      { collectionId, titleIds: ids },
      {
        onSuccess: () => {
          onClose();
          onSaved(successMessage);
        },
        onError: (err) => {
          setErrorMsg(
            err instanceof Error ? err.message : 'Failed to update top picks.'
          );
        },
      }
    );
  };

  return (
    <ResponsiveModal open={open} onClose={onClose} title="Edit top picks">
      <div className="space-y-4">
        <p className="text-sm text-muted">
          Select up to 3 titles in the order you want them pinned.
        </p>

        {errorMsg ? (
          <div
            role="alert"
            className="rounded-btn border border-pink bg-surface-2 px-3 py-2.5 text-sm text-pink"
          >
            {errorMsg}
          </div>
        ) : null}

        <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-card border border-border bg-surface-2">
          {items.map((item) => {
            const rankIndex = selectedIds.indexOf(item.title_id);
            const isSelected = rankIndex !== -1;
            const atLimit = !isSelected && selectedIds.length >= 3;
            const posterUrl = tmdbImage(item.title.poster_path, 'w185');

            return (
              <li key={item.title_id}>
                <button
                  type="button"
                  disabled={atLimit || setTopPicksMutation.isPending}
                  onClick={() => toggleTitle(item.title_id)}
                  className="flex min-h-[56px] w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors duration-150 ease-out hover:bg-surface disabled:opacity-45"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-12 w-8 shrink-0 overflow-hidden rounded-poster border border-border bg-surface">
                      {posterUrl ? (
                        <img
                          src={posterUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted">
                          <Film className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text">
                        {item.title.name}
                      </p>
                      {item.title.release_year ? (
                        <p className="text-xs text-muted">
                          {item.title.release_year}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                      isSelected
                        ? 'border-pink bg-pink text-bg'
                        : 'border-border bg-surface text-muted'
                    }`}
                  >
                    {isSelected ? rankIndex + 1 : '+'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <button
            type="button"
            disabled={setTopPicksMutation.isPending}
            onClick={() => savePicks([], 'Top picks reset to automatic')}
            className="min-h-[44px] px-1 text-sm font-medium text-muted hover:text-teal disabled:opacity-50"
          >
            Reset to automatic
          </button>

          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={setTopPicksMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={() => savePicks(selectedIds, 'Top picks updated')}
              isLoading={setTopPicksMutation.isPending}
            >
              Save
            </Button>
          </div>
        </div>
      </div>
    </ResponsiveModal>
  );
}
