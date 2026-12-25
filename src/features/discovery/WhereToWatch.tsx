import { useMemo } from 'react';
import { Tv } from 'lucide-react';
import { ErrorState } from '../../components/ui/ErrorState';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  DEFAULT_REGION,
  formatRegionName,
  groupProviders,
} from '../../lib/providers';
import {
  tmdbImage,
  type TmdbWatchProvidersResponse,
  type TmdbWatchRegionsResponse,
} from '../../lib/tmdb';

interface WhereToWatchProps {
  region: string;
  onRegionChange: (nextRegion: string) => void;
  providersData: TmdbWatchProvidersResponse | undefined;
  regionsData: TmdbWatchRegionsResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

export function WhereToWatch({
  region,
  onRegionChange,
  providersData,
  regionsData,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: WhereToWatchProps) {
  const regionResult = providersData?.results[region];
  const groups = useMemo(() => groupProviders(regionResult), [regionResult]);

  const sortedRegions = useMemo(() => {
    const raw = regionsData?.results ?? [];
    if (raw.length === 0) {
      return [{ code: DEFAULT_REGION, name: formatRegionName(DEFAULT_REGION, 'India') }];
    }
    return raw
      .map((r) => ({
        code: r.iso_3166_1,
        name: formatRegionName(r.iso_3166_1, r.english_name),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [regionsData]);

  const selectedRegionName = useMemo(() => {
    const match = sortedRegions.find((r) => r.code === region);
    return match?.name ?? formatRegionName(region);
  }, [sortedRegions, region]);

  const tmdbWatchLink = regionResult?.link;

  return (
    <section
      aria-label="Where to watch"
      className="space-y-4 border-t border-border pt-6"
    >
      <SectionHeader
        title="Where to watch"
        action={
          <div className="flex items-center gap-2">
            <label htmlFor="watch-region-select" className="text-xs text-muted">
              Region
            </label>
            <select
              id="watch-region-select"
              value={region}
              onChange={(e) => onRegionChange(e.target.value)}
              className="h-10 rounded-btn border border-border bg-surface-2 px-3 text-sm text-text focus:border-teal"
            >
              {sortedRegions.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {isLoading ? (
        <div className="flex gap-3" aria-label="Loading watch providers">
          <Skeleton className="h-12 w-12 rounded-poster" />
          <Skeleton className="h-12 w-12 rounded-poster" />
          <Skeleton className="h-12 w-12 rounded-poster" />
        </div>
      ) : isError ? (
        <ErrorState
          message={errorMessage ?? 'Could not load streaming availability.'}
          onRetry={onRetry}
        />
      ) : groups.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-4 space-y-1">
          <p className="text-sm text-text">
            Not available to stream in {selectedRegionName} right now.
          </p>
          <p className="text-xs text-muted">Availability changes often.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.key} className="space-y-2">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted">
                {group.label}
              </h3>
              <div className="flex flex-wrap gap-3">
                {group.providers.map((provider) => {
                  const logoUrl = tmdbImage(provider.logo_path, 'w92');
                  const content = (
                    <>
                      <div className="h-12 w-12 overflow-hidden rounded-poster border border-border bg-surface-2">
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted">
                            <Tv className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <span className="line-clamp-2 max-w-[64px] text-center text-xs text-muted group-hover:text-teal">
                        {provider.provider_name}
                      </span>
                    </>
                  );

                  return tmdbWatchLink ? (
                    <a
                      key={provider.provider_id}
                      href={tmdbWatchLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex flex-col items-center gap-1.5 rounded-btn p-1 transition-colors duration-150 ease-out"
                    >
                      {content}
                    </a>
                  ) : (
                    <div
                      key={provider.provider_id}
                      className="flex flex-col items-center gap-1.5 p-1"
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-muted">
        Streaming data provided by{' '}
        <a
          href="https://www.justwatch.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-teal hover:underline"
        >
          JustWatch
        </a>
        .
      </p>
    </section>
  );
}
