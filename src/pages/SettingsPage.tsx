import { Button } from '../components/ui/Button';
import { useAuth } from '../hooks/useAuth';

export function SettingsPage() {
  const { user, profile, signOut } = useAuth();

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-xl font-bold text-text md:text-2xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage your account and session.
        </p>
      </div>

      <section
        aria-label="Account details"
        className="rounded-card border border-border bg-surface p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-lg font-medium text-text">Account</h2>
          <p className="mt-1 text-sm text-muted">
            Signed in as <span className="text-text">{user?.email ?? 'Unknown'}</span>
          </p>
          {profile ? (
            <p className="mt-1 text-sm text-muted">
              Username: <span className="text-teal">@{profile.username}</span>
            </p>
          ) : null}
        </div>

        <div className="border-t border-border pt-4">
          <Button variant="secondary" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </section>
    </div>
  );
}
