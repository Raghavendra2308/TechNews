export function LoadingState({ label }: { label: string }) {
  return (
    <div
      className="grid place-items-center rounded-2xl border border-line bg-ink-900/70 p-[clamp(20px,4vh,64px)] text-[clamp(14px,1.1vw,18px)] text-ink-300"
      role="status"
      aria-live="polite"
    >
      {label}
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div
      className="grid place-items-center gap-4 rounded-2xl border border-red-500/30 bg-red-500/5 p-[clamp(20px,4vh,64px)] text-center"
      role="alert"
    >
      <p className="text-[clamp(14px,1.1vw,18px)] text-red-200">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-ink-950 transition hover:bg-accent-strong"
        >
          Retry
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  message,
}: {
  title: string
  message: string
}) {
  return (
    <div className="grid place-items-center gap-2 rounded-2xl border border-line bg-ink-900/70 p-[clamp(20px,4vh,64px)] text-center">
      <strong className="font-display text-[clamp(16px,1.4vw,24px)] text-ink-50">
        {title}
      </strong>
      <p className="max-w-[52ch] text-[clamp(13px,1vw,16px)] text-ink-400">
        {message}
      </p>
    </div>
  )
}
