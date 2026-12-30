import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  type CollectionReference,
  type DocumentData,
  type QueryConstraint,
  type Unsubscribe,
} from 'firebase/firestore'
import { firebaseFirestore } from '../../features/auth/firebase/firebase'

export const requireFirestore = () => {
  if (!firebaseFirestore) {
    throw new Error('Firebase is not configured for this application.')
  }
  return firebaseFirestore
}

export const collectionRef = <T extends DocumentData>(
  name: string,
): CollectionReference<T> =>
  collection(requireFirestore(), name) as CollectionReference<T>

export const recordFromDocument = <T>(
  snapshot: { id: string; data: () => DocumentData },
): T => ({ ...snapshot.data(), id: snapshot.id }) as T

export const withoutDocumentId = <T extends { id: string }>(
  record: T,
): Omit<T, 'id'> => {
  const data = { ...record }
  Reflect.deleteProperty(data, 'id')
  return data as Omit<T, 'id'>
}

export const getCollectionRecords = async <T>(
  name: string,
  constraints: QueryConstraint[] = [],
): Promise<T[]> => {
  const snapshot = await getDocs(
    query(collectionRef(name), ...constraints),
  )
  return snapshot.docs.map((document) => recordFromDocument<T>(document))
}

export const listenToCollection = <T>(
  name: string,
  constraints: QueryConstraint[],
  onRecords: (records: T[]) => void,
  onError: (error: Error) => void,
): Unsubscribe =>
  onSnapshot(
    query(collectionRef(name), ...constraints),
    (snapshot) =>
      onRecords(
        snapshot.docs.map((document) => recordFromDocument<T>(document)),
      ),
    onError,
  )

export const documentRef = (name: string, id: string) =>
  doc(requireFirestore(), name, id)
