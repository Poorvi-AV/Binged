import { forwardRef } from 'react';
import { Film } from 'lucide-react';
import type { PersonaResult } from '../../lib/persona';
import { PersonaEmblem } from './PersonaEmblem';

interface SharePersonaCardProps {
  persona: PersonaResult;
  totalHours: number;
  topGenres: string[];
  username: string;
}

export const SharePersonaCard = forwardRef<HTMLDivElement, SharePersonaCardProps>(
  function SharePersonaCard({ persona, totalHours, topGenres, username }, ref) {
    return (
      <div
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 pointer-events-none"
      >
        <div
          ref={ref}
          style={{ width: 1080, height: 1350 }}
          className="flex flex-col justify-between bg-bg p-16 text-text font-sans"
        >
          {/* Top wordmark */}
          <div className="flex items-center justify-between border-b border-border pb-10">
            <div className="flex items-center gap-4">
              <Film className="h-12 w-12 text-pink" />
              <span className="font-display text-2xl font-bold text-text">
                Binged
              </span>
            </div>
            <span className="max-w-[500px] truncate text-lg font-medium text-muted">
              @{username}
            </span>
          </div>

          {/* Center persona */}
          <div className="flex flex-col items-start gap-8 rounded-card border border-border bg-surface p-14">
            <PersonaEmblem personaKey={persona.key} size="lg" />

            <div className="space-y-4">
              <p className="text-lg font-medium uppercase tracking-widest text-teal">
                Viewer Persona
              </p>
              <h2 className="font-display text-2xl font-bold text-text">
                {persona.name}
              </h2>
              <p className="text-lg leading-relaxed text-muted">
                {persona.blurb}
              </p>
            </div>

            {persona.reasons.length > 0 ? (
              <p className="text-lg text-text">{persona.reasons[0]}</p>
            ) : null}
          </div>

          {/* Bottom stats */}
          <div className="flex items-end justify-between gap-8 border-t border-border pt-10">
            <div>
              <p className="font-display text-2xl font-bold text-teal">
                {totalHours} hours
              </p>
              <p className="mt-1 text-base text-muted">Total watched</p>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              {topGenres.slice(0, 3).map((genre) => (
                <span
                  key={genre}
                  className="rounded-full border border-border bg-surface-2 px-6 py-2.5 text-base font-medium text-text"
                >
                  {genre}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
);
