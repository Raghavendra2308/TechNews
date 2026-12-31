import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { appDb } from '../../../shared/database/db'
import {
  getLocalDataCounts,
  migrateLocalDataToCloud,
  type LocalMigrationResult,
  type MigrationProgress,
} from '../../../shared/firebase/localDataMigration'

const totalRecords = (result: Omit<LocalMigrationResult, 'alreadyPresent'>) =>
  result.officeEvents +
  result.birthdays +
  result.assets +
  result.settings +
  result.sourceRuns

export function LocalDataMigration() {
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<MigrationProgress | null>(null)
  const [result, setResult] = useState<LocalMigrationResult | null>(null)
  const [error, setError] = useState('')
  const countsQuery = useQuery({
    queryKey: ['migration', 'local-counts'],
    queryFn: () => getLocalDataCounts(appDb),
    retry: false,
  })
  const counts = countsQuery.data
  const localTotal = counts
    ? counts.officeEvents +
      counts.birthdays +
      counts.assets +
      counts.settings +
      counts.sourceRuns
    : 0

  const migrate = async () => {
    if (
      !window.confirm(
        'Copy this browser’s existing events, birthdays, app settings, source status and compressed images to Firestore? Local news is not copied. This does not delete local data.',
      )
    ) {
      return
    }
    setBusy(true)
    setError('')
    setResult(null)
    setProgress(null)
    try {
      const migrationResult = await migrateLocalDataToCloud(appDb, setProgress)
      setResult(migrationResult)
      await queryClient.invalidateQueries()
      await countsQuery.refetch()
    } catch (migrationError) {
      setError(
        migrationError instanceof Error
          ? migrationError.message
          : 'Local data migration failed. Local data was not deleted; retry is safe.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="grid gap-4 rounded-2xl border border-cyan-300/10 bg-ink-900/70 p-6">
      <div>
        <h2 className="font-display text-xl text-ink-50">
          Migrate this browser’s data to Firestore
        </h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-400">
          This copies existing events, birthdays, shared app settings, source
          status, and uploaded images. Local news is not copied to Firebase;
          the public dashboard reads it from the Cloudflare Worker. Images are compressed
          before being stored as Firestore asset documents. It does not delete
          local records. Run the migration separately in every browser profile that
          contains data you need to keep.
        </p>
      </div>

      {countsQuery.isPending ? (
        <p className="text-sm text-ink-400" role="status">
          Checking local records…
        </p>
      ) : countsQuery.isError ? (
        <p className="text-sm text-red-200" role="alert">
          {countsQuery.error.message}
        </p>
      ) : (
        <div className="text-sm text-ink-300">
          {localTotal} local record(s);{' '}
          {counts?.news
            ? `${counts.news} local news article(s) will remain in this browser and will not be copied to Firebase; `
            : ''}
          {counts?.completedAt
            ? `last completed ${new Date(counts.completedAt).toLocaleString()}`
            : 'not yet migrated from this browser'}
        </div>
      )}

      {busy && progress && (
        <div className="grid gap-2" role="status" aria-live="polite">
          <p className="text-sm text-ink-200">
            Migrating {progress.phase}: {progress.completed} of {progress.total}
          </p>
          <progress
            className="h-2 w-full accent-emerald-400"
            value={progress.completed}
            max={Math.max(progress.total, 1)}
          />
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200" role="alert">
          {error}
        </p>
      )}

      {result && (
        <p className="rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm text-accent-soft" role="status">
          Migration finished: {totalRecords(result)} new record(s) copied;
          {' '}{result.alreadyPresent} already existed in Firebase.
        </p>
      )}

      <button
        type="button"
        className="justify-self-start rounded-full bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50"
        disabled={busy || countsQuery.isPending || countsQuery.isError || localTotal === 0}
        onClick={() => void migrate()}
      >
        {busy
          ? 'Migrating…'
          : counts?.completedAt
            ? 'Migrate newly added local data'
            : 'Migrate local data'}
      </button>
    </section>
  )
}
