import { PrismaClient } from "../../generated/prisma/client";
import { env } from "./index";

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: env.databaseUrl,
    },
  },
});

export const connectDB = async (): Promise<void> => {
  await prisma.$connect();
  console.info("Connected to the database.");
};

export const disconnectDB = async (): Promise<void> => {
  await prisma.$disconnect();
};

export default prisma;
