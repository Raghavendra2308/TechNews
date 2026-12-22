import "../config";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { disconnectDB } from "../config/db";
import { provisionFirstAdmin } from "../models/user.model";

const credentialsSchema = z.object({
  ADMIN_EMAIL: z.string().trim().email().transform((email) => email.toLowerCase()),
  ADMIN_PASSWORD: z
    .string()
    .min(12, "ADMIN_PASSWORD must contain at least 12 characters")
    .refine(
      (password) => Buffer.byteLength(password, "utf8") <= 72,
      "ADMIN_PASSWORD must not exceed 72 bytes",
    ),
});

const main = async (): Promise<void> => {
  const parsed = credentialsSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map(({ path, message }) => `${path.join(".")}: ${message}`)
      .join("; ");
    throw new Error(`Invalid admin provisioning configuration: ${details}`);
  }

  const passwordHash = await bcrypt.hash(parsed.data.ADMIN_PASSWORD, 12);
  const admin = await provisionFirstAdmin(
    parsed.data.ADMIN_EMAIL,
    passwordHash,
  );
  console.info(`Provisioned first admin account (${admin.email}).`);
};

main().catch((error: unknown) => {
  console.error(
    "Admin provisioning failed:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
}).finally(async () => {
  await disconnectDB();
});
