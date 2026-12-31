import { z } from 'zod'

export interface SiteMaintenanceState {
  enabled: boolean
}

const siteMaintenanceSchema = z.object({
  enabled: z.boolean(),
}).strict()

export const parseSiteMaintenanceState = (
  value: unknown | null,
): SiteMaintenanceState =>
  value === null ? { enabled: false } : siteMaintenanceSchema.parse(value)
