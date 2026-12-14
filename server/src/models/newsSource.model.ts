import prisma from "../config/db";
import { newsSources } from "../config/newsSources";

export const upsertNewsSources = async (): Promise<void> => {
  await Promise.all(
    newsSources.map((source) =>
      prisma.newsSource.upsert({
        where: { name: source.name },
        update: source,
        create: source,
      }),
    ),
  );
};
