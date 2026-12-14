import { upsertNewsSources } from "../models/newsSource.model";

export const ensureNewsSourcesExist = async (): Promise<void> => {
  try {
    await upsertNewsSources();
    console.info("News sources are ready.");
  } catch (error) {
    console.error("Failed to ensure news sources exist:", error);
    throw error;
  }
};
