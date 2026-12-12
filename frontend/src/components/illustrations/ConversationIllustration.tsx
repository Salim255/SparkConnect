import { useId } from 'react';
import { cn } from '../../lib/cn';

/**
 * Two people's chat bubbles meeting in a heart — the "talk first" idea.
 * Pure SVG, original artwork.
 */
export function ConversationIllustration({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 420 360"
      className={cn('h-auto w-full', className)}
      role="img"
      aria-labelledby={`${id}-title`}
    >
      <title id={`${id}-title`}>Two chat bubbles connecting with a heart</title>
      <defs>
        <linearGradient id={`${id}-pink`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff9ec2" />
          <stop offset="1" stopColor="#ef4b88" />
        </linearGradient>
        <linearGradient id={`${id}-violet`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c4b3ff" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id={`${id}-heart`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fb6fa3" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
        <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#4a2189" floodOpacity="0.18" />
        </filter>
      </defs>

      {/* soft orbit rings */}
      <ellipse
        cx="210"
        cy="190"
        rx="190"
        ry="140"
        fill="none"
        stroke="#ddd4ff"
        strokeDasharray="4 10"
      />
      <ellipse
        cx="210"
        cy="190"
        rx="140"
        ry="100"
        fill="none"
        stroke="#ffc8dd"
        strokeDasharray="2 8"
      />

      {/* left bubble */}
      <g filter={`url(#${id}-shadow)`} className="origin-center animate-float">
        <path
          d="M40 70h150a26 26 0 0 1 26 26v62a26 26 0 0 1-26 26H92l-30 26 6-26H40a26 26 0 0 1-26-26V96a26 26 0 0 1 26-26Z"
          fill={`url(#${id}-pink)`}
        />
        <rect x="44" y="104" width="120" height="12" rx="6" fill="white" opacity="0.9" />
        <rect x="44" y="128" width="84" height="12" rx="6" fill="white" opacity="0.65" />
        <circle cx="180" cy="134" r="10" fill="white" opacity="0.85" />
      </g>

      {/* right bubble */}
      <g
        filter={`url(#${id}-shadow)`}
        style={{ animationDelay: '-3.5s' }}
        className="animate-float"
      >
        <path
          d="M380 170H230a26 26 0 0 0-26 26v58a26 26 0 0 0 26 26h98l30 26-6-26h28a26 26 0 0 0 26-26v-58a26 26 0 0 0-26-26Z"
          fill={`url(#${id}-violet)`}
        />
        <rect x="236" y="202" width="128" height="12" rx="6" fill="white" opacity="0.9" />
        <rect x="236" y="226" width="96" height="12" rx="6" fill="white" opacity="0.65" />
        <rect x="236" y="250" width="56" height="12" rx="6" fill="white" opacity="0.5" />
      </g>

      {/* heart where the conversation meets */}
      <g filter={`url(#${id}-shadow)`} transform="translate(176 126)">
        <circle cx="34" cy="34" r="34" fill="white" />
        <path
          d="M34 52s-15-9-15-20c0-5.6 4.1-9.2 8.6-9.2 2.8 0 5 1.4 6.4 3.4 1.4-2 3.6-3.4 6.4-3.4 4.5 0 8.6 3.6 8.6 9.2 0 11-15 20-15 20Z"
          fill={`url(#${id}-heart)`}
        />
      </g>

      {/* sparkles */}
      {[
        [330, 70, 1],
        [70, 270, 0.8],
        [372, 120, 0.55],
        [118, 40, 0.6],
      ].map(([x, y, s], index) => (
        <path
          key={index}
          transform={`translate(${x} ${y}) scale(${s})`}
          d="m0-16 4 12 12 4-12 4-4 12-4-12-12-4 12-4Z"
          fill={index % 2 ? '#a688fc' : '#fb6fa3'}
          opacity="0.85"
        />
      ))}
    </svg>
  );
}
