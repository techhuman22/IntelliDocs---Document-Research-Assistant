/** A page with three coloured index tabs. */
export function Logo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <path fill="hsl(var(--c-dashboard))" d="M28 6h7a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-7z" />
      <path fill="hsl(var(--c-chat))" d="M28 15h7a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-7z" />
      <path fill="hsl(var(--c-quiz))" d="M28 24h7a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-7z" />
      <rect x="3" y="2" width="28" height="36" rx="5" fill="#fffdf8" stroke="#171a2c" strokeWidth="2.4" />
      <path
        d="M10 13h14M10 20h14M10 27h8"
        stroke="#171a2c"
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
