export function AdminSettings() {
  return (
    <div className="grid gap-6">
      <section className="grid gap-2">
        <h1 className="font-display text-3xl text-ink-50">News feed</h1>
        <p className="max-w-3xl text-sm leading-6 text-ink-400">
          External news is fetched from the Cloudflare Worker API. Source
          configuration and scheduled fetching are managed by the Worker, not
          by Firebase settings in this dashboard.
        </p>
      </section>

      <section className="grid gap-3 rounded-2xl border border-line bg-ink-900/70 p-6">
        <h2 className="font-display text-xl text-ink-50">Shared news feed</h2>
        <p className="text-sm leading-6 text-ink-400">
          TVs read processed articles directly from the Worker. Fetched news
          is not copied into Firestore; Firebase remains available for admin
          authentication and admin-managed application content.
        </p>
        <a
          href="https://starktechfeed-worker.ragavendrra9.workers.dev"
          target="_blank"
          rel="noopener noreferrer"
          className="justify-self-start text-sm font-semibold text-accent underline underline-offset-4"
        >
          Open the Worker feed
        </a>
      </section>
    </div>
  )
}
