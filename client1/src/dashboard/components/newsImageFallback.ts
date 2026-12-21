import type { NewsArticle } from "../../news.types";
import {
  categoryFallbackImages,
  GLOBAL_FALLBACK_IMAGE,
} from "../../../../server/src/config/imageConfig";

export { GLOBAL_FALLBACK_IMAGE };

interface CategoryRotation {
  order: string[];
  nextIndex: number;
  lastImage: string | null;
  assignments: Record<string, string>;
}

interface RotationState {
  categories: Record<string, CategoryRotation>;
}

const STORAGE_KEY = "techfeed.category-fallback-rotation.v1";
const MAX_SAVED_ARTICLES = 500;
const knownFallbackImages = new Set(Object.values(categoryFallbackImages).flat());
let rotationState: RotationState | null = null;
let persistenceDisabled = false;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item): item is string => typeof item === "string");

const shuffle = (images: string[]): string[] => {
  const shuffled = [...images];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
};

const readRotationState = (): RotationState => {
  if (rotationState) return rotationState;

  rotationState = { categories: {} };
  if (typeof window === "undefined" || persistenceDisabled) return rotationState;

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return rotationState;

    const parsed: unknown = JSON.parse(saved);
    if (!isRecord(parsed) || !isRecord(parsed.categories)) {
      throw new Error("Saved category fallback rotation has an invalid format");
    }

    for (const [category, images] of Object.entries(categoryFallbackImages)) {
      const savedCategory = parsed.categories[category];
      if (!isRecord(savedCategory)) continue;

      const order = savedCategory.order;
      const nextIndex = savedCategory.nextIndex;
      const lastImage = savedCategory.lastImage;
      if (
        !isStringArray(order) ||
        order.length !== images.length ||
        !order.every((image) => images.includes(image)) ||
        new Set(order).size !== images.length ||
        typeof nextIndex !== "number" ||
        !Number.isInteger(nextIndex) ||
        nextIndex < 0 ||
        nextIndex > order.length ||
        (lastImage !== null && (typeof lastImage !== "string" || !images.includes(lastImage)))
      ) {
        continue;
      }

      const assignments: Record<string, string> = {};
      if (isRecord(savedCategory.assignments)) {
        for (const [articleId, image] of Object.entries(savedCategory.assignments)) {
          if (typeof image === "string" && images.includes(image)) {
            assignments[articleId] = image;
          }
        }
      }

      rotationState.categories[category] = {
        order: [...order],
        nextIndex,
        lastImage,
        assignments,
      };
    }
  } catch (error) {
    console.error("Could not load saved category fallback rotation", error);
    persistenceDisabled = true;
  }

  return rotationState;
};

const saveRotationState = (state: RotationState): void => {
  if (typeof window === "undefined" || persistenceDisabled) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("Could not save category fallback rotation", error);
    persistenceDisabled = true;
  }
};

const createCategoryRotation = (): CategoryRotation => ({
  order: [],
  nextIndex: 0,
  lastImage: null,
  assignments: {},
});

export const isCategoryFallbackImage = (image: string): boolean =>
  knownFallbackImages.has(image);

export const getFallbackImage = (
  article: Pick<NewsArticle, "id" | "title" | "category">,
): string => {
  const category = article.category ?? "";
  const images = categoryFallbackImages[category];
  if (!images?.length) return GLOBAL_FALLBACK_IMAGE;

  const state = readRotationState();
  const rotation = state.categories[category] ?? createCategoryRotation();
  state.categories[category] = rotation;

  const articleId = String(article.id);
  const assignedImage = rotation.assignments[articleId];
  if (assignedImage && images.includes(assignedImage)) return assignedImage;

  if (rotation.nextIndex >= rotation.order.length) {
    rotation.order = shuffle(images);
    if (rotation.order.length > 1 && rotation.order[0] === rotation.lastImage) {
      [rotation.order[0], rotation.order[1]] = [rotation.order[1], rotation.order[0]];
    }
    rotation.nextIndex = 0;
  }

  const image = rotation.order[rotation.nextIndex];
  rotation.nextIndex += 1;
  rotation.lastImage = image;
  rotation.assignments[articleId] = image;

  const articleIds = Object.keys(rotation.assignments);
  for (const oldArticleId of articleIds.slice(0, articleIds.length - MAX_SAVED_ARTICLES)) {
    delete rotation.assignments[oldArticleId];
  }

  saveRotationState(state);
  return image;
};
