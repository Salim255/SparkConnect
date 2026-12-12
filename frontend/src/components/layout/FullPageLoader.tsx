import { LogoMark } from '../illustrations/Logo';

export function FullPageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-aurora" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4">
        <span className="relative">
          <span
            className="absolute inset-0 animate-ping rounded-xl bg-blush-300/40"
            aria-hidden="true"
          />
          <LogoMark className="relative size-12" />
        </span>
        <p className="text-sm font-medium text-ink-500">{label}</p>
      </div>
    </div>
  );
}
