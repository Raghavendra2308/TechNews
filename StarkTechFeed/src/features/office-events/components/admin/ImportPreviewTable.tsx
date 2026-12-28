import type { ImportPreview } from '../../../../shared/utils/importWorkbook'

export function ImportPreviewTable<T>({
  preview,
  labelColumn,
}: {
  preview: ImportPreview<T>
  labelColumn: (row: T) => string
}) {
  return (
    <div className="grid gap-3">
      {preview.fatalErrors.length > 0 ? (
        preview.fatalErrors.map((error) => (
          <p
            key={error}
            className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"
            role="alert"
          >
            {error}
          </p>
        ))
      ) : (
        <>
          <p className="text-sm text-ink-300">
            {preview.valid.length} row(s) ready to import ·{' '}
            {preview.duplicateCount} duplicate(s) · {preview.invalidCount}{' '}
            invalid row(s)
          </p>
          <div className="max-h-[42dvh] overflow-auto rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-ink-850 text-xs uppercase tracking-wide text-ink-400">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Record</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Detail</th>
                </tr>
              </thead>
              <tbody>
                {preview.results.map((result) => (
                  <tr
                    key={result.rowNumber}
                    className={
                      result.status === 'valid'
                        ? 'bg-transparent'
                        : result.status === 'duplicate'
                          ? 'bg-yellow-500/5'
                          : 'bg-red-500/5'
                    }
                  >
                    <td className="px-3 py-2 text-ink-400">{result.rowNumber}</td>
                    <td className="px-3 py-2 text-ink-50">
                      {result.data ? labelColumn(result.data) : '—'}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          result.status === 'valid'
                            ? 'bg-accent/15 text-accent'
                            : result.status === 'duplicate'
                              ? 'bg-yellow-500/15 text-yellow-200'
                              : 'bg-red-500/15 text-red-200'
                        }`}
                      >
                        {result.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-ink-300">
                      {result.error ?? 'Ready to import'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
