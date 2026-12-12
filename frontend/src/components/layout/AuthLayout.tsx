import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ConversationIllustration } from '../illustrations/ConversationIllustration';
import { Logo } from '../illustrations/Logo';

const highlights = [
  'Conversation-first matching',
  'Voice & video when you’re ready',
  'Playful virtual dates',
];

/**
 * Split-screen layout for sign-in and sign-up. On large screens a branded
 * panel sits beside the form; on small screens the form takes the full width.
 */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-aurora lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden bg-spark-gradient lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-24 size-[28rem] rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-20 size-[30rem] rounded-full bg-iris-900/20 blur-3xl"
        />

        <Link to="/" className="relative w-fit rounded-xl" aria-label="SparkConnect home">
          <Logo tone="light" />
        </Link>

        <div className="relative mx-auto w-full max-w-md py-10">
          <div className="rounded-[2rem] bg-white/12 p-6 ring-1 ring-white/25 backdrop-blur-sm">
            <ConversationIllustration />
          </div>
        </div>

        <div className="relative max-w-md text-white">
          <p className="font-display text-3xl leading-tight font-semibold xl:text-4xl">
            Real conversations.
            <br />
            Real sparks.
          </p>
          <ul className="mt-6 space-y-2.5 text-white/90">
            {highlights.map((item) => (
              <li key={item} className="flex items-center gap-3">
                <span
                  className="grid size-6 place-items-center rounded-full bg-white/20"
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 20 20" className="size-3.5" fill="currentColor">
                    <path d="M7.7 13.3 4.4 10l-1.1 1.1 4.4 4.4 9-9-1.1-1.1z" />
                  </svg>
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 py-8 sm:px-10 lg:min-h-0 lg:px-14 lg:py-12">
        <Link to="/" className="w-fit rounded-xl lg:hidden" aria-label="SparkConnect home">
          <Logo />
        </Link>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md animate-fade-up">
            <div className="rounded-[2rem] bg-white/85 p-7 shadow-card ring-1 ring-white backdrop-blur-xl sm:p-10">
              <h1 className="font-display text-3xl font-bold tracking-tight text-ink-900">
                {title}
              </h1>
              <p className="mt-2 text-ink-500">{subtitle}</p>
              <div className="mt-8">{children}</div>
            </div>
            {footer ? <div className="mt-6 text-center text-sm text-ink-500">{footer}</div> : null}
          </div>
        </div>

        <p className="text-center text-xs text-ink-400">
          SparkConnect is for adults aged 18 and over.
        </p>
      </main>
    </div>
  );
}
