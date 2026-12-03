export default function Loading() {
  return (
    <div className="grid min-h-[60vh] place-items-center p-8" role="status">
      <span className="size-8 animate-spin rounded-full border-4 border-blue-ink border-r-transparent" aria-hidden />
      <span className="sr-only">Loading the toy train…</span>
    </div>
  );
}
