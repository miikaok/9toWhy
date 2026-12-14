export function Loading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="loading-indicator fixed inset-0 z-50 grid place-items-center"
    >
      <span className="size-7 rounded-full border-2 border-primary/25 border-t-primary motion-safe:animate-spin" />
    </div>
  )
}
