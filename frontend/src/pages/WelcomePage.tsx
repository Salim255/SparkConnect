import { ConversationIllustration } from '../components/illustrations/ConversationIllustration';
import { Logo } from '../components/illustrations/Logo';
import { ButtonLink } from '../components/ui/Button';
import { useAuth } from '../features/auth/useAuth';

const features = [
  {
    title: 'Talk first',
    body: 'Profiles are a starting point. Conversations are where chemistry really shows.',
    icon: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z" />,
    tint: 'bg-blush-100 text-blush-700',
  },
  {
    title: 'Mutual by design',
    body: 'You only connect when the interest goes both ways — no unwanted messages.',
    icon: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />,
    tint: 'bg-iris-100 text-iris-700',
  },
  {
    title: 'Dates, wherever you are',
    body: 'Voice, video and playful virtual dates when you’re ready to take the next step.',
    icon: (
      <>
        <rect x="3" y="6" width="13" height="12" rx="3" />
        <path d="m16 10 5-3v10l-5-3" />
      </>
    ),
    tint: 'bg-blush-100 text-blush-700',
  },
];

export function WelcomePage() {
  const { status } = useAuth();
  const signedIn = status === 'authenticated';

  return (
    <div className="min-h-dvh overflow-hidden bg-aurora">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6 sm:px-8">
        <Logo />
        <nav aria-label="Account" className="flex items-center gap-2">
          {signedIn ? (
            <ButtonLink to="/dashboard">Open SparkConnect</ButtonLink>
          ) : (
            <>
              <ButtonLink to="/login" variant="ghost" className="hidden sm:inline-flex">
                Sign in
              </ButtonLink>
              <ButtonLink to="/register">Join free</ButtonLink>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-8 pb-16 sm:px-8 lg:grid-cols-2 lg:pt-16 lg:pb-24">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3.5 py-1.5 text-sm font-medium text-iris-700 shadow-soft ring-1 ring-iris-100">
              <span className="size-2 rounded-full bg-blush-500" aria-hidden="true" />
              Dating, conversation first
            </p>
            <h1 className="mt-6 font-display text-4xl leading-[1.08] font-bold tracking-tight text-ink-900 sm:text-5xl lg:text-6xl">
              Real conversations.
              <br />
              <span className="text-gradient">Real sparks.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-600">
              SparkConnect helps you meet people through the way they talk, laugh and listen — not
              just the way they photograph.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              {signedIn ? (
                <ButtonLink to="/dashboard" size="lg">
                  Go to your dashboard
                </ButtonLink>
              ) : (
                <>
                  <ButtonLink to="/register" size="lg">
                    Create your account
                  </ButtonLink>
                  <ButtonLink to="/login" size="lg" variant="secondary">
                    I already have an account
                  </ButtonLink>
                </>
              )}
            </div>
            <p className="mt-5 text-sm text-ink-400">Free to join · Adults 18+ only</p>
          </div>

          <div className="relative mx-auto w-full max-w-lg">
            <div
              aria-hidden="true"
              className="absolute inset-8 -z-0 rounded-full bg-gradient-to-br from-blush-200/70 to-iris-200/70 blur-3xl"
            />
            <ConversationIllustration className="relative" />
          </div>
        </section>

        <section
          aria-labelledby="features-heading"
          className="mx-auto max-w-6xl px-5 pb-20 sm:px-8"
        >
          <h2 id="features-heading" className="sr-only">
            What makes SparkConnect different
          </h2>
          <ul className="grid gap-5 md:grid-cols-3">
            {features.map((feature) => (
              <li
                key={feature.title}
                className="rounded-3xl bg-white/80 p-7 shadow-soft ring-1 ring-white backdrop-blur"
              >
                <span
                  className={`grid size-12 place-items-center rounded-2xl ${feature.tint}`}
                  aria-hidden="true"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="size-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {feature.icon}
                  </svg>
                </span>
                <h3 className="mt-5 font-display text-lg font-semibold text-ink-900">
                  {feature.title}
                </h3>
                <p className="mt-2 leading-relaxed text-ink-500">{feature.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-white/70 py-8 text-center text-sm text-ink-400">
        © {new Date().getFullYear()} SparkConnect
      </footer>
    </div>
  );
}
