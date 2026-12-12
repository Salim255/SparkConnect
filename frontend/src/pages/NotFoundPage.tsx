import { LostIllustration } from '../components/illustrations/LostIllustration';
import { Logo } from '../components/illustrations/Logo';
import { ButtonLink } from '../components/ui/Button';
import { useAuth } from '../features/auth/useAuth';

export function NotFoundPage() {
  const { status } = useAuth();
  const home = status === 'authenticated' ? '/dashboard' : '/';

  return (
    <div className="flex min-h-dvh flex-col bg-aurora px-5 py-6 sm:px-8">
      <Logo />
      <main className="flex flex-1 flex-col items-center justify-center text-center animate-fade-up">
        <LostIllustration className="w-56 sm:w-64" />
        <p className="mt-6 text-sm font-semibold tracking-widest text-blush-600 uppercase">
          Error 404
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
          This page wandered off
        </h1>
        <p className="mt-3 max-w-md text-ink-500">
          The page you’re looking for doesn’t exist or may have moved. Let’s get you back somewhere
          familiar.
        </p>
        <ButtonLink to={home} className="mt-8" size="lg">
          Take me home
        </ButtonLink>
      </main>
    </div>
  );
}
