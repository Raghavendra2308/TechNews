import { useEffect, useState } from "react";

const LATEST_WINDOW_MS = 25 * 60_000;

export function LatestBadge({ publishedAt }: { publishedAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  const publishedAtMs = Date.parse(publishedAt);

  useEffect(() => {
    if (!Number.isFinite(publishedAtMs)) return;

    const currentTime = Date.now();
    const nextTransitionAt = currentTime < publishedAtMs
      ? publishedAtMs
      : publishedAtMs + LATEST_WINDOW_MS;
    if (nextTransitionAt <= currentTime) return;

    const timeout = window.setTimeout(
      () => setNow(Date.now()),
      nextTransitionAt - currentTime,
    );
    return () => window.clearTimeout(timeout);
  }, [now, publishedAtMs]);

  const age = now - publishedAtMs;
  if (!Number.isFinite(publishedAtMs) || age < 0 || age >= LATEST_WINDOW_MS) {
    return null;
  }

  return (
    <span className="latest-news-badge" aria-label="Published within the last 25 minutes">
      LATEST
    </span>
  );
}
