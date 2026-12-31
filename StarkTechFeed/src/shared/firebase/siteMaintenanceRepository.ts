import { getDoc, onSnapshot, setDoc } from 'firebase/firestore'
import { requireCloudAdmin } from './adminAccess'
import { documentRef } from './cloudStore'
import {
  parseSiteMaintenanceState,
  type SiteMaintenanceState,
} from './siteMaintenanceState'

export const SITE_MAINTENANCE_DOCUMENT_ID = 'siteMaintenance'

export const readCloudSiteMaintenance =
  async (): Promise<SiteMaintenanceState> => {
    const snapshot = await getDoc(
      documentRef('appSettings', SITE_MAINTENANCE_DOCUMENT_ID),
    )
    return parseSiteMaintenanceState(
      snapshot.exists() ? snapshot.data() : null,
    )
  }

export const subscribeCloudSiteMaintenance = (
  next: (state: SiteMaintenanceState) => void,
  error: (error: Error) => void,
) =>
  onSnapshot(
    documentRef('appSettings', SITE_MAINTENANCE_DOCUMENT_ID),
    (snapshot) => {
      try {
        next(
          parseSiteMaintenanceState(
            snapshot.exists() ? snapshot.data() : null,
          ),
        )
      } catch (parseError) {
        error(
          parseError instanceof Error
            ? parseError
            : new Error('Site maintenance status is invalid.'),
        )
      }
    },
    error,
  )

export const updateCloudSiteMaintenance = async (
  enabled: boolean,
): Promise<void> => {
  await requireCloudAdmin()
  const state = parseSiteMaintenanceState({ enabled })
  await setDoc(
    documentRef('appSettings', SITE_MAINTENANCE_DOCUMENT_ID),
    state,
  )
}
