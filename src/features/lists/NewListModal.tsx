import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { ResponsiveModal } from '../../components/ui/ResponsiveModal';
import type { TitleType } from '../../lib/database.types';
import { LIST_NAME_MAX_LENGTH, validateListName } from '../../lib/lists';

interface NewListModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  submitLabel: string;
  initialName?: string;
  type?: TitleType;
  existingNames: string[];
  isLoading: boolean;
  serverError: string | null;
  onSubmit: (trimmedName: string) => void;
}

export function NewListModal({
  open,
  onClose,
  title,
  submitLabel,
  initialName = '',
  existingNames,
  isLoading,
  serverError,
  onSubmit,
}: NewListModalProps) {
  const [name, setName] = useState(initialName);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setTouched(false);
    }
  }, [open, initialName]);

  const validation = validateListName(name, existingNames);
  const displayError =
    serverError ?? (touched && !validation.valid ? validation.error : null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!validation.valid) {
      return;
    }
    onSubmit(validation.trimmed);
  };

  return (
    <ResponsiveModal open={open} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="list-name-input" className="text-sm font-medium text-text">
              List name
            </label>
            <span
              className={`text-xs font-medium ${
                name.trim().length > LIST_NAME_MAX_LENGTH ? 'text-pink' : 'text-muted'
              }`}
            >
              {name.trim().length}/{LIST_NAME_MAX_LENGTH}
            </span>
          </div>
          <input
            id="list-name-input"
            type="text"
            maxLength={LIST_NAME_MAX_LENGTH + 5}
            placeholder="e.g. Weekend picks"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setTouched(true);
            }}
            className={`h-11 rounded-btn border bg-surface-2 px-3 text-base text-text placeholder:text-muted transition-colors duration-150 ease-out ${
              displayError ? 'border-pink' : 'border-border focus:border-teal'
            }`}
          />
          {displayError ? (
            <p className="text-xs text-pink" role="alert">
              {displayError}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-3 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading} disabled={!validation.valid}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </ResponsiveModal>
  );
}
