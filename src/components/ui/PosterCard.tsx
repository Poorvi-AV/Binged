import { Link } from 'react-router-dom';
import { Film, Star } from 'lucide-react';
import type { TitleType } from '../../lib/database.types';
import { tmdbImage } from '../../lib/tmdb';

interface PosterCardProps {
  tmdbId: number;
  type: TitleType;
  title: string;
  posterPath: string | null;
  releaseYear: number | null;
  rating?: number | null;
  className?: string;
}

export function PosterCard({
  tmdbId,
  type,
  title,
  posterPath,
  releaseYear,
  rating,
  className = '',
}: PosterCardProps) {
  const src185 = tmdbImage(posterPath, 'w185');
  const src342 = tmdbImage(posterPath, 'w342');
  const src500 = tmdbImage(posterPath, 'w500');

  return (
    <Link
      to={`/title/${type}/${tmdbId}`}
      className={`group block rounded-poster focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2 focus-visible:ring-offset-bg ${className}`}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-poster border border-border bg-surface">
        {src342 ? (
          <img
            src={src342}
            srcSet={`${src185} 185w, ${src342} 342w, ${src500} 500w`}
            sizes="(max-width: 767px) 33vw, (max-width: 1023px) 25vw, 200px"
            alt={title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center">
            <Film className="h-7 w-7 text-muted" aria-hidden="true" />
            <span className="line-clamp-3 text-xs font-medium text-muted">
              {title}
            </span>
          </div>
        )}

        {typeof rating === 'number' && rating > 0 ? (
          <div className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-bg/90 px-2 py-0.5 text-xs font-medium text-pink border border-border">
            <Star className="h-3 w-3 fill-pink text-pink" aria-hidden="true" />
            <span>{rating.toFixed(1)}</span>
          </div>
        ) : null}
      </div>

      <div className="mt-2 space-y-0.5">
        <p className="line-clamp-1 text-sm font-medium text-text group-hover:text-teal transition-colors duration-150 ease-out">
          {title}
        </p>
        {releaseYear ? (
          <p className="text-xs text-muted">{releaseYear}</p>
        ) : (
          <p className="text-xs text-muted">&nbsp;</p>
        )}
      </div>
    </Link>
  );
}
