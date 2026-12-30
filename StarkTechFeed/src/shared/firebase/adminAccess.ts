import { appDb } from '../database/db'
import {
  isAdminUser,
  requireAdminAuthorization,
} from '../../features/auth/services/firebaseAuthService'
import { firebaseAuth } from '../../features/auth/firebase/firebase'

export const requireCloudAdmin = async (): Promise<void> => {
  await requireAdminAuthorization(appDb)
  if (!firebaseAuth?.currentUser || !isAdminUser(firebaseAuth.currentUser)) {
    throw new Error('The signed-in Firebase user is not authorized to write shared data.')
  }
}
