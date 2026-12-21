import { Link } from 'react-router-dom';
import { Film } from 'lucide-react';
import { Button } from '../components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-4 py-12 text-text">
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-pink">
          <Film className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="font-display text-2xl font-bold text-teal">404</p>
        <h1 className="font-display text-xl font-bold text-text">
          Page not found
        </h1>
        <p className="text-sm text-muted">
          The page you are looking for does not exist or has moved.
        </p>
        <div className="pt-2">
          <Link to="/">
            <Button>Go home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
