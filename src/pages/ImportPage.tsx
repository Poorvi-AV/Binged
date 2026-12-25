import { useRef, useState, type DragEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import {
  runLetterboxdImport,
  type ImportOptions,
  type ImportProgress,
  type ImportReport,
} from '../features/import/runner';
import { useAuth } from '../hooks/useAuth';
import {
  mergeLetterboxdExports,
  toUnmatchedCsv,
  validateCsvHeaders,
  type LetterboxdDiaryRow,
  type LetterboxdMergeResult,
  type LetterboxdRatingRow,
  type LetterboxdReviewRow,
  type LetterboxdWatchedRow,
  type LetterboxdWatchlistRow,
} from '../lib/letterboxdImport';

type WizardStep = 1 | 2 | 3 | 4;

const STEP_LABELS = ['Upload', 'Review', 'Import', 'Report'];

const REQUIRED_COLUMNS: Record<string, string[]> = {
  'watched.csv': ['Date', 'Name', 'Year'],
  'diary.csv': ['Date', 'Name', 'Year', 'Watched Date'],
  'ratings.csv': ['Date', 'Name', 'Year', 'Rating'],
  'reviews.csv': ['Date', 'Name', 'Year', 'Review'],
  'watchlist.csv': ['Date', 'Name', 'Year'],
};

const SUPPORTED_CSV_NAMES = new Set(Object.keys(REQUIRED_COLUMNS));

export function ImportPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [step, setStep] = useState<WizardStep>(1);
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const [merged, setMerged] = useState<LetterboxdMergeResult | null>(null);
  const [options, setOptions] = useState<ImportOptions>({
    includeReviews: true,
    importWatchlist: true,
    overwriteExisting: false,
  });

  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const parseFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setParseError(null);
    setIsParsing(true);

    try {
      const Papa = (await import('papaparse')).default;
      const csvTexts = new Map<string, string>();

      for (const file of files) {
        const lowerName = file.name.toLowerCase();
        if (lowerName.endsWith('.zip')) {
          const { unzipSync, strFromU8 } = await import('fflate');
          const buf = new Uint8Array(await file.arrayBuffer());
          const entries = unzipSync(buf);
          for (const [entryPath, data] of Object.entries(entries)) {
            const base = entryPath.split('/').pop()?.toLowerCase() ?? '';
            if (SUPPORTED_CSV_NAMES.has(base)) {
              csvTexts.set(base, strFromU8(data));
            }
          }
        } else if (lowerName.endsWith('.csv')) {
          if (SUPPORTED_CSV_NAMES.has(lowerName)) {
            csvTexts.set(lowerName, await file.text());
          }
        }
      }

      if (csvTexts.size === 0) {
        setParseError(
          'No supported Letterboxd CSV files found. Upload the .zip export or watched.csv, diary.csv, ratings.csv, reviews.csv, or watchlist.csv.'
        );
        return;
      }

      const parsedTables: {
        watched?: LetterboxdWatchedRow[];
        diary?: LetterboxdDiaryRow[];
        ratings?: LetterboxdRatingRow[];
        reviews?: LetterboxdReviewRow[];
        watchlist?: LetterboxdWatchlistRow[];
      } = {};

      for (const [fileName, text] of csvTexts.entries()) {
        const res = Papa.parse<Record<string, string>>(text, {
          header: true,
          skipEmptyLines: true,
        });

        const headerErr = validateCsvHeaders(
          res.meta.fields,
          REQUIRED_COLUMNS[fileName],
          fileName
        );
        if (headerErr) {
          setParseError(headerErr);
          return;
        }

        if (fileName === 'watched.csv') {
          parsedTables.watched = res.data as LetterboxdWatchedRow[];
        } else if (fileName === 'diary.csv') {
          parsedTables.diary = res.data as LetterboxdDiaryRow[];
        } else if (fileName === 'ratings.csv') {
          parsedTables.ratings = res.data as LetterboxdRatingRow[];
        } else if (fileName === 'reviews.csv') {
          parsedTables.reviews = res.data as LetterboxdReviewRow[];
        } else if (fileName === 'watchlist.csv') {
          parsedTables.watchlist = res.data as LetterboxdWatchlistRow[];
        }
      }

      const mergedResult = mergeLetterboxdExports(parsedTables);
      if (
        mergedResult.films.length === 0 &&
        mergedResult.watchlist.length === 0
      ) {
        setParseError('No films were found in the uploaded files.');
        return;
      }

      setMerged(mergedResult);
      setStep(2);
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : 'Could not read the uploaded files.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files.length > 0) {
      void parseFiles(event.dataTransfer.files);
    }
  };

  const startImport = async () => {
    if (!user || !merged) return;
    setImportError(null);
    setStep(3);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await runLetterboxdImport({
        userId: user.id,
        merged,
        options,
        signal: controller.signal,
        onProgress: setProgress,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['logs', user.id] }),
        queryClient.invalidateQueries({ queryKey: ['userLogs', user.id] }),
        queryClient.invalidateQueries({ queryKey: ['userLogCounts', user.id] }),
        queryClient.invalidateQueries({
          queryKey: ['userHistoryGenres', user.id],
        }),
        queryClient.invalidateQueries({ queryKey: ['userRatedLogs', user.id] }),
        queryClient.invalidateQueries({ queryKey: ['statsData', user.id] }),
        queryClient.invalidateQueries({
          queryKey: ['collections', user.id, 'movie'],
        }),
      ]);

      setReport(result);
      setStep(4);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Import failed unexpectedly.'
      );
    } finally {
      abortRef.current = null;
    }
  };

  const handleDownloadUnmatched = () => {
    if (!report || report.unmatched.length === 0) return;
    const csv = toUnmatchedCsv(report.unmatched);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'letterboxd-unmatched.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const resetWizard = () => {
    setStep(1);
    setMerged(null);
    setProgress(null);
    setReport(null);
    setParseError(null);
    setImportError(null);
  };

  const progressPercent =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.completed / progress.total) * 100))
      : 0;

  return (
    <div className="space-y-8 max-w-2xl">
      <header className="border-b border-border pb-4">
        <h1 className="font-display text-xl font-bold text-text md:text-2xl">
          Import from Letterboxd
        </h1>
        <p className="mt-1 text-sm text-muted">
          Movies only. Everything is processed in your browser—your files never
          leave your device.
        </p>
      </header>

      {/* Step indicator */}
      <nav aria-label="Import steps">
        <ol className="grid grid-cols-4 gap-2">
          {STEP_LABELS.map((label, idx) => {
            const num = (idx + 1) as WizardStep;
            const isCurrent = step === num;
            const isDone = step > num;
            return (
              <li
                key={label}
                aria-current={isCurrent ? 'step' : undefined}
                className={`rounded-btn border px-3 py-2 text-center text-xs font-medium ${
                  isCurrent
                    ? 'border-pink bg-surface-2 text-pink'
                    : isDone
                      ? 'border-teal bg-surface text-teal'
                      : 'border-border bg-surface text-muted'
                }`}
              >
                {num}. {label}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step 1: Upload */}
      {step === 1 ? (
        <section aria-label="Upload Letterboxd export" className="space-y-5">
          <div className="rounded-card border border-border bg-surface p-5 space-y-2 text-sm text-muted">
            <p className="font-medium text-text">How to export from Letterboxd</p>
            <p>
              In Letterboxd, open <strong>Settings → Data → Export your data</strong>{' '}
              to download a <code className="text-teal">.zip</code> archive, then
              drop it below (or select individual CSV files).
            </p>
          </div>

          {parseError ? (
            <div
              role="alert"
              className="rounded-btn border border-pink bg-surface-2 px-4 py-3 text-sm text-pink"
            >
              {parseError}
            </div>
          ) : null}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed p-10 text-center transition-colors duration-150 ease-out ${
              isDragging
                ? 'border-teal bg-surface-2'
                : 'border-border bg-surface'
            }`}
          >
            <Upload className="h-8 w-8 text-muted" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-text">
                Drop your Letterboxd .zip or .csv files here
              </p>
              <p className="text-xs text-muted">
                Supports watched.csv, diary.csv, ratings.csv, reviews.csv, and
                watchlist.csv
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,.csv"
              multiple
              className="sr-only"
              aria-label="Choose Letterboxd export files"
              onChange={(e) => {
                if (e.target.files) {
                  void parseFiles(e.target.files);
                }
              }}
            />

            <Button
              variant="secondary"
              isLoading={isParsing}
              loadingLabel="Reading files..."
              onClick={() => fileInputRef.current?.click()}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              Choose files
            </Button>
          </div>
        </section>
      ) : null}

      {/* Step 2: Review */}
      {step === 2 && merged ? (
        <section aria-label="Review import summary" className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-card border border-border bg-surface p-4">
              <p className="font-display text-xl font-bold text-teal">
                {merged.summary.watchedCount}
              </p>
              <p className="text-xs text-muted">Films watched</p>
            </div>
            <div className="rounded-card border border-border bg-surface p-4">
              <p className="font-display text-xl font-bold text-teal">
                {merged.summary.ratedCount}
              </p>
              <p className="text-xs text-muted">With ratings</p>
            </div>
            <div className="rounded-card border border-border bg-surface p-4">
              <p className="font-display text-xl font-bold text-teal">
                {merged.summary.reviewedCount}
              </p>
              <p className="text-xs text-muted">With reviews</p>
            </div>
            <div className="rounded-card border border-border bg-surface p-4">
              <p className="font-display text-xl font-bold text-teal">
                {merged.summary.watchlistCount}
              </p>
              <p className="text-xs text-muted">In watchlist</p>
            </div>
          </div>

          {merged.truncatedReviewsCount > 0 ? (
            <p className="text-xs text-muted">
              {merged.truncatedReviewsCount}{' '}
              {merged.truncatedReviewsCount === 1
                ? 'review exceeds'
                : 'reviews exceed'}{' '}
              500 characters and will be shortened.
            </p>
          ) : null}

          <div className="divide-y divide-border rounded-card border border-border bg-surface">
            <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-text">Include reviews</p>
                <p className="text-xs text-muted">
                  Import text reviews up to 500 characters
                </p>
              </div>
              <input
                type="checkbox"
                checked={options.includeReviews}
                onChange={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    includeReviews: e.target.checked,
                  }))
                }
                className="h-5 w-5 accent-pink"
              />
            </label>

            <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-text">
                  Import watchlist as a list
                </p>
                <p className="text-xs text-muted">
                  Creates a movie list named &ldquo;Letterboxd watchlist&rdquo;
                </p>
              </div>
              <input
                type="checkbox"
                checked={options.importWatchlist}
                onChange={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    importWatchlist: e.target.checked,
                  }))
                }
                className="h-5 w-5 accent-pink"
              />
            </label>

            <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-text">
                  Overwrite my existing logs
                </p>
                <p className="text-xs text-muted">
                  Replace ratings, dates, and reviews for films you already
                  logged
                </p>
              </div>
              <input
                type="checkbox"
                checked={options.overwriteExisting}
                onChange={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    overwriteExisting: e.target.checked,
                  }))
                }
                className="h-5 w-5 accent-pink"
              />
            </label>
          </div>

          <div className="flex flex-wrap justify-between gap-3">
            <Button variant="secondary" onClick={resetWizard}>
              Back
            </Button>
            <Button onClick={() => void startImport()}>Start import</Button>
          </div>
        </section>
      ) : null}

      {/* Step 3: Matching and importing */}
      {step === 3 ? (
        <section
          aria-label="Importing progress"
          className="rounded-card border border-border bg-surface p-6 space-y-5"
        >
          {importError ? (
            <div
              role="alert"
              className="rounded-btn border border-pink bg-surface-2 px-4 py-3 text-sm text-pink"
            >
              {importError}
            </div>
          ) : null}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-text">
                {progress?.message ?? 'Preparing import...'}
              </span>
              <span className="text-xs font-medium text-teal">
                {progressPercent}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Import progress"
              aria-valuenow={progress?.completed ?? 0}
              aria-valuemin={0}
              aria-valuemax={progress?.total ?? 100}
              className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2"
            >
              <div
                className="h-full rounded-full bg-teal transition-all duration-150 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="flex justify-end">
            {importError ? (
              <Button variant="secondary" onClick={resetWizard}>
                Start over
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => abortRef.current?.abort()}
              >
                Cancel
              </Button>
            )}
          </div>
        </section>
      ) : null}

      {/* Step 4: Report */}
      {step === 4 && report ? (
        <section aria-label="Import report" className="space-y-6">
          <div className="rounded-card border border-border bg-surface p-5 space-y-4">
            <div className="flex items-center gap-2.5 text-teal">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-text">
                {report.cancelled ? 'Import cancelled' : 'Import complete'}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <p className="font-display text-xl font-bold text-teal">
                  {report.importedLogs}
                </p>
                <p className="text-xs text-muted">Logs imported</p>
              </div>
              <div>
                <p className="font-display text-xl font-bold text-text">
                  {report.skippedExisting}
                </p>
                <p className="text-xs text-muted">Skipped (already logged)</p>
              </div>
              <div>
                <p className="font-display text-xl font-bold text-pink">
                  {report.unmatched.length}
                </p>
                <p className="text-xs text-muted">Unmatched</p>
              </div>
            </div>

            {report.importedWatchlist > 0 ? (
              <p className="text-sm text-muted">
                Added {report.importedWatchlist} titles to{' '}
                <span className="text-text">Letterboxd watchlist</span>.
              </p>
            ) : null}
          </div>

          {report.errors.length > 0 ? (
            <div
              role="alert"
              className="rounded-card border border-pink bg-surface-2 p-4 space-y-1 text-xs text-pink"
            >
              <p className="font-medium">Some batches had errors:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {report.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {report.unmatched.length > 0 ? (
            <div className="rounded-card border border-border bg-surface p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-base font-bold text-text">
                  Unmatched films ({report.unmatched.length})
                </h3>
                <Button variant="secondary" onClick={handleDownloadUnmatched}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download unmatched as CSV
                </Button>
              </div>

              <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-btn border border-border bg-surface-2 text-sm">
                {report.unmatched.map((item, idx) => (
                  <li
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <span className="text-text">{item.name}</span>
                    <span className="text-xs text-muted">
                      {item.year ?? '—'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/watched">
              <Button>Open Watched</Button>
            </Link>
            {report.watchlistId ? (
              <Link to={`/lists/${report.watchlistId}`}>
                <Button variant="secondary">Open Letterboxd watchlist</Button>
              </Link>
            ) : null}
            <Button variant="ghost" onClick={resetWizard}>
              Import more
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
