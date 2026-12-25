import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { BarChart3, Compass } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { SegmentedTabs, type TabOption } from '../components/ui/SegmentedTabs';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast, useToast } from '../components/ui/Toast';
import { PersonaCard } from '../features/stats/PersonaCard';
import { SharePersonaCard } from '../features/stats/SharePersonaCard';
import { getDemoStatsLogs } from '../features/stats/demoData';
import { useSavePersona, useStatsData } from '../features/stats/hooks';
import { useAuth } from '../hooks/useAuth';
import type { TitleType } from '../lib/database.types';
import { computePersona } from '../lib/persona';
import {
  computeGenreBreakdown,
  computeMonthlyActivity,
  computeStatsSummary,
} from '../lib/stats';

type GenreFilter = 'all' | TitleType;

const GENRE_TABS: TabOption<GenreFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'movie', label: 'Movies' },
  { value: 'series', label: 'Series' },
];

const CHART_COLORS = [
  'var(--color-chart-1)',
  'var(--color-chart-2)',
  'var(--color-chart-3)',
  'var(--color-chart-4)',
  'var(--color-chart-5)',
  'var(--color-chart-6)',
];

function useCountUp(target: number, disabled: boolean): number {
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (disabled || target <= 0) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const duration = 500;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased * 10) / 10);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, disabled]);

  return display;
}

function StatsSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading stats">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  );
}

export function StatsPage() {
  const [searchParams] = useSearchParams();
  const demoParam = import.meta.env.DEV ? searchParams.get('demo') : null;
  const isDemo = Boolean(import.meta.env.DEV && demoParam);

  const { profile } = useAuth();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const { message: toastMessage, showToast } = useToast();
  const [genreFilter, setGenreFilter] = useState<GenreFilter>('all');
  const [isExporting, setIsExporting] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);

  const statsQuery = useStatsData();
  const savePersonaMutation = useSavePersona();

  const logs = useMemo(() => {
    if (import.meta.env.DEV && demoParam) {
      return getDemoStatsLogs(demoParam);
    }
    return statsQuery.data ?? [];
  }, [demoParam, statsQuery.data]);

  const summary = useMemo(() => computeStatsSummary(logs), [logs]);
  const genreSlices = useMemo(
    () => computeGenreBreakdown(logs, genreFilter),
    [logs, genreFilter]
  );
  const allGenreSlices = useMemo(
    () => computeGenreBreakdown(logs, 'all'),
    [logs]
  );
  const monthlyBuckets = useMemo(() => computeMonthlyActivity(logs), [logs]);
  const persona = useMemo(() => computePersona(logs), [logs]);
  const distinctTitlesCount = useMemo(
    () => new Set(logs.map((l) => l.title.id)).size,
    [logs]
  );

  const animatedHours = useCountUp(summary.totalHours, shouldReduceMotion);

  // Persist persona key to profiles.persona when changed (skip in demo mode)
  const lastSavedRef = useRef<string | null>(null);
  useEffect(() => {
    if (isDemo || !statsQuery.isSuccess || !profile) return;
    if (
      profile.persona !== persona.key &&
      lastSavedRef.current !== persona.key
    ) {
      lastSavedRef.current = persona.key;
      savePersonaMutation.mutate(persona.key);
    }
  }, [isDemo, statsQuery.isSuccess, profile, persona.key, savePersonaMutation]);

  const handleDownloadCard = async () => {
    if (!shareRef.current || isExporting) return;
    setIsExporting(true);
    try {
      const { toPng } = await import('html-to-image');
      const dataUrl = await toPng(shareRef.current, {
        width: 1080,
        height: 1350,
        pixelRatio: 1,
      });

      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], 'binged-persona.png', {
        type: 'image/png',
      });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `${persona.name} on Binged`,
        });
      } else {
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = 'binged-persona.png';
        link.click();
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      showToast('Could not export persona card.');
    } finally {
      setIsExporting(false);
    }
  };

  if (!isDemo && statsQuery.isLoading) {
    return <StatsSkeleton />;
  }

  if (!isDemo && statsQuery.isError) {
    return (
      <ErrorState
        message={
          statsQuery.error instanceof Error
            ? statsQuery.error.message
            : 'Failed to load your stats.'
        }
        onRetry={() => void statsQuery.refetch()}
      />
    );
  }

  if (logs.length === 0) {
    return (
      <div className="space-y-6">
        <div className="border-b border-border pb-4">
          <h1 className="font-display text-xl font-bold text-text md:text-2xl">
            Stats &amp; Persona
          </h1>
        </div>
        <EmptyState
          icon={BarChart3}
          title="No stats yet"
          description="Log a few titles and your stats will appear here."
          action={
            <Link to="/search">
              <Button variant="secondary">
                <Compass className="h-4 w-4" aria-hidden="true" />
                Browse
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const top3GenreNames = allGenreSlices
    .filter((s) => s.genre !== 'Other')
    .slice(0, 3)
    .map((s) => s.genre);

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-xl font-bold text-text md:text-2xl">
          Stats &amp; Persona
        </h1>
        <p className="mt-1 text-sm text-muted">
          Your personal watch time, genres, and viewing character.
        </p>
      </div>

      {isDemo ? (
        <div
          role="status"
          className="rounded-btn border border-teal bg-surface-2 px-4 py-2 text-xs font-medium text-teal"
        >
          Demo data active ({logs.length} sample logs)
        </div>
      ) : null}

      {/* Top row: 2 columns at 1024px+ (hours hero left, persona card right) */}
      <section aria-label="Viewing summary and persona" className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-stretch">
          <div className="flex flex-col justify-center rounded-card border border-border bg-surface p-6">
            <p className="font-display text-2xl font-bold text-teal">
              {animatedHours}
            </p>
            <p className="mt-1 text-sm font-medium text-text">hours watched</p>
            <p className="mt-2 text-xs text-muted">
              {summary.movieHours} h movies, {summary.seriesHours} h series
            </p>
            <p className="mt-1 text-xs text-muted">
              Hours include episodes of series you are still watching.
            </p>
          </div>

          <PersonaCard
            persona={persona}
            totalHours={summary.totalHours}
            topGenres={top3GenreNames}
            loggedCount={distinctTitlesCount}
            onDownload={() => void handleDownloadCard()}
            isDownloading={isExporting}
          />
        </div>

        {/* Metric cards row */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-card border border-border bg-surface p-4">
            <p className="font-display text-xl font-bold text-teal">
              {summary.moviesLogged}
            </p>
            <p className="mt-1 text-xs text-muted">Movies logged</p>
          </div>
          <div className="rounded-card border border-border bg-surface p-4">
            <p className="font-display text-xl font-bold text-teal">
              {summary.seriesLogged}
            </p>
            <p className="mt-1 text-xs text-muted">Series logged</p>
          </div>
          <div className="rounded-card border border-border bg-surface p-4">
            <p className="font-display text-xl font-bold text-teal">
              {summary.episodesWatched}
            </p>
            <p className="mt-1 text-xs text-muted">Episodes watched</p>
          </div>
          <div className="rounded-card border border-border bg-surface p-4">
            <p className="font-display text-xl font-bold text-teal">
              {summary.averageRating !== null
                ? summary.averageRating.toFixed(1)
                : '—'}
            </p>
            <p className="mt-1 text-xs text-muted">Average rating</p>
          </div>
        </div>
      </section>

      {/* Charts: 1 col mobile, 2 cols 1024px+ */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Genre breakdown */}
        <section
          aria-label="Genre breakdown"
          className="rounded-card border border-border bg-surface p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-text">
              Genres
            </h2>
            <SegmentedTabs
              options={GENRE_TABS}
              value={genreFilter}
              onChange={setGenreFilter}
              ariaLabel="Filter genres by type"
            />
          </div>

          {genreSlices.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted">
              No genre data for this selection.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <div aria-hidden="true" className="h-52 w-full max-w-[200px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart accessibilityLayer={false}>
                      <Pie
                        data={genreSlices}
                        dataKey="titlesCount"
                        nameKey="genre"
                        innerRadius={50}
                        outerRadius={82}
                        paddingAngle={2}
                        stroke="none"
                        rootTabIndex={-1}
                        isAnimationActive={!shouldReduceMotion}
                      >
                        {genreSlices.map((slice, index) => (
                          <Cell
                            key={slice.genre}
                            fill={
                              slice.genre === 'Other'
                                ? 'var(--color-chart-other)'
                                : CHART_COLORS[index % CHART_COLORS.length]
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                          borderRadius: '8px',
                          color: 'var(--color-text)',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <ul className="w-full flex-1 space-y-2.5 text-sm">
                  {genreSlices.map((slice, index) => {
                    const color =
                      slice.genre === 'Other'
                        ? 'var(--color-chart-other)'
                        : CHART_COLORS[index % CHART_COLORS.length];
                    return (
                      <li
                        key={slice.genre}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span className="truncate text-text">
                            {slice.genre}
                          </span>
                        </div>
                        <span className="shrink-0 text-right text-xs tabular-nums text-text">
                          {slice.titlesCount}{' '}
                          <span className="text-muted">
                            {slice.titlesCount === 1 ? 'title' : 'titles'} ·{' '}
                          </span>
                          {slice.hours} <span className="text-muted">h</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <p className="text-xs text-muted">
                Titles with several genres count in each.
              </p>
            </div>
          )}

          {/* Screen-reader alternative */}
          <div className="sr-only">
            <p>
              Genre breakdown ({genreFilter}):{' '}
              {genreSlices
                .map((s) => `${s.genre} ${s.titlesCount} titles (${s.hours} hours)`)
                .join(', ')}
            </p>
            <table>
              <caption>Genre breakdown</caption>
              <thead>
                <tr>
                  <th>Genre</th>
                  <th>Titles</th>
                  <th>Hours</th>
                </tr>
              </thead>
              <tbody>
                {genreSlices.map((s) => (
                  <tr key={s.genre}>
                    <td>{s.genre}</td>
                    <td>{s.titlesCount}</td>
                    <td>{s.hours}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Monthly activity */}
        <section
          aria-label="Monthly activity"
          className="rounded-card border border-border bg-surface p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-text">
              Monthly activity
            </h2>
            <div className="flex items-center gap-2 text-xs text-muted">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-full bg-pink"
              />
              <span>This month</span>
            </div>
          </div>

          <p className="text-xs text-muted">hours</p>

          <div aria-hidden="true" className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                accessibilityLayer={false}
                data={monthlyBuckets}
                margin={{ top: 4, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="var(--color-border)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--color-border)' }}
                  tickLine={false}
                  interval={0}
                  angle={-30}
                  textAnchor="end"
                  height={44}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--color-surface-2)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const item = payload[0].payload as (typeof monthlyBuckets)[number];
                    return (
                      <div className="rounded-btn border border-border bg-surface-2 px-3 py-2 text-xs text-text">
                        <p>
                          {item.fullLabel}:{' '}
                          <span className="font-medium text-teal">
                            {item.hours} h
                          </span>
                          , {item.titlesCount}{' '}
                          {item.titlesCount === 1 ? 'title' : 'titles'}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="hours"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={!shouldReduceMotion}
                >
                  {monthlyBuckets.map((bucket) => (
                    <Cell
                      key={bucket.monthKey}
                      fill={
                        bucket.isCurrentMonth
                          ? 'var(--color-pink)'
                          : 'var(--color-teal)'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="sr-only">
            <p>
              Monthly hours watched over the last 12 months:{' '}
              {monthlyBuckets
                .map((b) => `${b.fullLabel}: ${b.hours} hours, ${b.titlesCount} titles`)
                .join('; ')}
            </p>
            <table>
              <caption>Monthly activity</caption>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Hours</th>
                  <th>Titles</th>
                </tr>
              </thead>
              <tbody>
                {monthlyBuckets.map((b) => (
                  <tr key={b.monthKey}>
                    <td>{b.fullLabel}</td>
                    <td>{b.hours}</td>
                    <td>{b.titlesCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {summary.missingRuntimeCount > 0 ? (
        <p className="text-xs text-muted">
          {summary.missingRuntimeCount}{' '}
          {summary.missingRuntimeCount === 1 ? 'title has' : 'titles have'} no
          runtime data and {summary.missingRuntimeCount === 1 ? 'is' : 'are'} not
          counted in hours.
        </p>
      ) : null}

      <SharePersonaCard
        ref={shareRef}
        persona={persona}
        totalHours={summary.totalHours}
        topGenres={top3GenreNames}
        username={profile?.username ?? 'viewer'}
      />

      <Toast message={toastMessage} />
    </div>
  );
}
