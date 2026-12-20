import type { UsernameStatus } from '../../hooks/useUsernameAvailability';

export function UsernameStatusText({ status }: { status: UsernameStatus }) {
  if (status === 'idle' || status === 'unchanged') {
    return null;
  }

  if (status === 'checking') {
    return <p className="text-xs text-muted">Checking availability...</p>;
  }

  if (status === 'available') {
    return <p className="text-xs text-teal">Username is available</p>;
  }

  if (status === 'taken') {
    return (
      <p className="text-xs text-pink" role="alert">
        That username is already taken
      </p>
    );
  }

  if (status === 'invalid') {
    return (
      <p className="text-xs text-pink" role="alert">
        Use 3–20 lowercase letters, numbers, or underscores.
      </p>
    );
  }

  return (
    <p className="text-xs text-muted">Could not verify availability right now.</p>
  );
}
