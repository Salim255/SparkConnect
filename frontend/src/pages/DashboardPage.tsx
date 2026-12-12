import { useAuth } from '../features/auth/useAuth';

const upcoming = [
  {
    title: 'Discover',
    body: 'Browse thoughtfully curated profiles.',
    accent: 'from-blush-400 to-blush-600',
  },
  { title: 'Matches', body: 'See who liked you back.', accent: 'from-iris-400 to-iris-600' },
  {
    title: 'Messages',
    body: 'Real-time chat with your matches.',
    accent: 'from-blush-400 to-iris-500',
  },
  {
    title: 'Virtual dates',
    body: 'Voice, video and playful activities.',
    accent: 'from-iris-400 to-blush-500',
  },
];

function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-10 animate-fade-up">
      <section className="relative overflow-hidden rounded-[2rem] bg-spark-gradient px-6 py-10 text-white shadow-glow sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="absolute -top-16 -right-10 size-64 rounded-full bg-white/15 blur-2xl"
        />
        <p className="relative text-sm font-medium text-white/80">{greeting()}</p>
        <h1 className="relative mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          Welcome, {user?.firstName}
        </h1>
        <p className="relative mt-3 max-w-xl text-white/90">
          Your account is ready. We’re putting the finishing touches on the features below — check
          back soon.
        </p>
      </section>

      <section aria-labelledby="coming-soon">
        <h2 id="coming-soon" className="font-display text-xl font-semibold text-ink-900">
          Coming soon
        </h2>
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {upcoming.map((item) => (
            <li
              key={item.title}
              className="rounded-3xl bg-white/85 p-6 shadow-soft ring-1 ring-white"
            >
              <span
                className={`block h-1.5 w-12 rounded-full bg-gradient-to-r ${item.accent}`}
                aria-hidden="true"
              />
              <h3 className="mt-5 font-semibold text-ink-900">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{item.body}</p>
              <span className="mt-4 inline-block rounded-full bg-ink-100 px-2.5 py-1 text-xs font-medium text-ink-500">
                In development
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
