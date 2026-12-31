import { getDoc, onSnapshot, setDoc } from 'firebase/firestore'
import { requireCloudAdmin } from './adminAccess'
import { documentRef } from './cloudStore'
import { parseNewsAutoFetchEnabled } from './newsAutoFetchSettings'

export const NEWS_AUTO_FETCH_DOCUMENT_ID = 'news.autoFetchEnabled'

export const readNewsAutoFetchEnabled = async (): Promise<boolean> => {
  const snapshot = await getDoc(
    documentRef('appSettings', NEWS_AUTO_FETCH_DOCUMENT_ID),
  )
  return parseNewsAutoFetchEnabled(
    snapshot.exists() ? snapshot.data() : null,
  )
}

export const subscribeNewsAutoFetchEnabled = (
  next: (enabled: boolean) => void,
  error: (error: Error) => void,
) =>
  onSnapshot(
    documentRef('appSettings', NEWS_AUTO_FETCH_DOCUMENT_ID),
    (snapshot) => {
      try {
        next(
          parseNewsAutoFetchEnabled(
            snapshot.exists() ? snapshot.data() : null,
          ),
        )
      } catch (parseError) {
        error(
          parseError instanceof Error
            ? parseError
            : new Error('Automatic news fetch setting is invalid.'),
        )
      }
    },
    error,
  )

export const updateNewsAutoFetchEnabled = async (
  enabled: boolean,
): Promise<void> => {
  await requireCloudAdmin()
  await setDoc(
    documentRef('appSettings', NEWS_AUTO_FETCH_DOCUMENT_ID),
    { value: enabled },
  )
}
