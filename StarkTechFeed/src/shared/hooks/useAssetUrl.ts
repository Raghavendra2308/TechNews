export const useAssetUrl = (
  imageData: string | null | undefined,
  mimeType: string | null = null,
): { url: string | null; mimeType: string | null } => ({
  url: imageData ?? null,
  mimeType,
})
