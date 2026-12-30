export interface NewsAutoFetchDocument {
  value: boolean
}

export const parseNewsAutoFetchEnabled = (
  value: unknown | null,
): boolean => {
  if (value === null) return true
  if (
    typeof value !== 'object' ||
    value === null ||
    !('value' in value) ||
    typeof value.value !== 'boolean'
  ) {
    throw new Error('Automatic news fetch setting is invalid.')
  }
  return value.value
}
