/** A small paper plane drifting off course — for the 404 page. Original SVG. */
export function LostIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 160" className={className} aria-hidden="true">
      <path
        d="M20 130c40-10 52-60 96-60s52 34 90 18"
        fill="none"
        stroke="#c4b3ff"
        strokeWidth="2.5"
        strokeDasharray="3 9"
        strokeLinecap="round"
      />
      <g transform="translate(176 40) rotate(-14)">
        <path d="M0 22 52 0 34 46 24 30Z" fill="#ef4b88" />
        <path d="M24 30 52 0 18 26Z" fill="#b81c61" />
        <path d="m24 30 2 14 8-14Z" fill="#961a51" />
      </g>
      <circle cx="30" cy="40" r="5" fill="#ffc8dd" />
      <circle cx="60" cy="22" r="3" fill="#ddd4ff" />
      <path d="m110 26 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#a688fc" />
    </svg>
  );
}
