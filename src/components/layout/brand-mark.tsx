/** Hills and the toy train: the site's mark. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={className}>
      <path d="M2 32 L14 14 L20 22 L26 10 L38 32Z" fill="currentColor" opacity=".35" />
      <rect x="8" y="24" width="20" height="8" rx="2" fill="currentColor" />
      <rect x="11" y="18" width="8" height="7" rx="1" fill="currentColor" />
      <circle cx="13" cy="34" r="2.5" fill="currentColor" />
      <circle cx="23" cy="34" r="2.5" fill="currentColor" />
    </svg>
  );
}
