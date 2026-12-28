import { EventsImportPanel } from '../../office-events/components/admin/EventsImportPanel'
import { BirthdaysImportPanel } from '../../birthdays/components/admin/BirthdaysImportPanel'

export function AdminImports() {
  return (
    <div className="grid gap-6">
      <section className="grid gap-2">
        <h1 className="font-display text-3xl text-ink-50">Excel import</h1>
        <p className="text-sm text-ink-400">
          Both importers validate every row with Zod, flag duplicates and row
          errors, and import only the rows you confirm.
        </p>
      </section>
      <EventsImportPanel />
      <BirthdaysImportPanel />
    </div>
  )
}
