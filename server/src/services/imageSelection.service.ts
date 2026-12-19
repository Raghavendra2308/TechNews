import {
  categoryFallbackImages,
  GLOBAL_FALLBACK_IMAGE,
} from "../config/imageConfig";

const VALID_IMAGE_PROTOCOL = /^https?:\/\//i;

export interface RssImageCandidate {
  url?: string | null;
  type?: string | null;
}

export const isValidOriginalImage = (value: string | null): boolean => {
  if (typeof value !== "string" || !VALID_IMAGE_PROTOCOL.test(value.trim())) {
    return false;
  }
  try {
    const url = new URL(value.trim());
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.hostname.length > 0
    );
  } catch {
    return false;
  }
};

export const selectRssImage = (
  ...candidates: Array<RssImageCandidate | null | undefined>
): string | null => {
  for (const candidate of candidates) {
    const url = candidate?.url?.trim();
    const type = candidate?.type?.trim();
    if (!url || !isValidOriginalImage(url)) continue;
    if (type && !/^image\//i.test(type)) continue;
    return url;
  }
  return null;
};

export const selectCategoryFallbackImage = (
  category: string,
  stableKey: string,
): string => {
  const images = categoryFallbackImages[category];
  if (!images || images.length === 0) return GLOBAL_FALLBACK_IMAGE;

  let hash = 0;
  for (const character of stableKey) {
    hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0;
  }
  return images[Math.abs(hash) % images.length];
};

export const selectNewsImage = (
  originalImage: string | null,
  category: string,
  stableKey: string,
): string => {
  const image = originalImage?.trim();
  if (image && isValidOriginalImage(image)) return image;
  return selectCategoryFallbackImage(category, stableKey);
};
