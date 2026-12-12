import { useId } from 'react';
import { cn } from '../../lib/cn';

/** SparkConnect mark: a heart with a four-point spark, in an original design. */
export function LogoMark({ className }: { className?: string }) {
  const gradientId = useId();
  return (
    <svg viewBox="0 0 40 40" className={cn('size-9', className)} aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--color-blush-400)" />
          <stop offset="1" stopColor="var(--color-iris-500)" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${gradientId})`} />
      <path
        d="M20 30.5s-9-5.5-9-12.3c0-3.4 2.5-5.6 5.2-5.6 1.7 0 3 .8 3.8 2.1.8-1.3 2.1-2.1 3.8-2.1 2.7 0 5.2 2.2 5.2 5.6 0 6.8-9 12.3-9 12.3Z"
        fill="white"
      />
      <path d="m29 5.5 1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1Z" fill="white" opacity="0.92" />
    </svg>
  );
}

export function Logo({
  className,
  tone = 'dark',
}: {
  className?: string;
  tone?: 'dark' | 'light';
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      <span
        className={cn(
          'font-display text-xl font-bold tracking-tight',
          tone === 'light' ? 'text-white' : 'text-ink-900',
        )}
      >
        Spark<span className={tone === 'light' ? 'text-blush-100' : 'text-gradient'}>Connect</span>
      </span>
    </span>
  );
}
