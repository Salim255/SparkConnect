import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { describeAuthError } from '../features/auth/error-messages';
import { useAuth } from '../features/auth/useAuth';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'long' });

export function SettingsPage() {
  const { user, logoutEverywhere } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogoutEverywhere() {
    setBusy(true);
    setError(null);
    try {
      await logoutEverywhere();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(describeAuthError(err));
      setBusy(false);
    }
  }

  if (!user) return null;

  const rows = [
    { label: 'Name', value: `${user.firstName} ${user.lastName}` },
    { label: 'Email', value: user.email },
    { label: 'Account status', value: user.status.charAt(0).toUpperCase() + user.status.slice(1) },
    { label: 'Member since', value: dateFormatter.format(new Date(user.createdAt)) },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-8 animate-fade-up">
      <header>
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink-900">
          Account settings
        </h1>
        <p className="mt-2 text-ink-500">Manage your account details and active sessions.</p>
      </header>

      <section
        aria-labelledby="account-details"
        className="rounded-3xl bg-white/85 p-6 shadow-soft ring-1 ring-white sm:p-8"
      >
        <h2 id="account-details" className="font-semibold text-ink-900">
          Account details
        </h2>
        <dl className="mt-5 divide-y divide-ink-100">
          {rows.map((row) => (
            <div key={row.label} className="grid gap-1 py-3.5 sm:grid-cols-3 sm:gap-4">
              <dt className="text-sm text-ink-500">{row.label}</dt>
              <dd className="text-sm font-medium break-words text-ink-900 sm:col-span-2">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-ink-400">
          Editing your profile and password will be available soon.
        </p>
      </section>

      <section
        aria-labelledby="security"
        className="rounded-3xl bg-white/85 p-6 shadow-soft ring-1 ring-white sm:p-8"
      >
        <h2 id="security" className="font-semibold text-ink-900">
          Security
        </h2>
        <p className="mt-2 text-sm text-ink-500">
          Signed in on a shared or lost device? Sign out of every session, including this one.
        </p>
        {error ? <Alert className="mt-4">{error}</Alert> : null}
        <Button
          variant="danger"
          className="mt-5"
          onClick={handleLogoutEverywhere}
          loading={busy}
          loadingText="Signing out everywhere…"
        >
          Sign out of all devices
        </Button>
      </section>
    </div>
  );
}
