import { Role } from "../../generated/prisma/client";
import prisma from "../config/db";

export const findUserForLogin = (email: string) =>
  prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, passwordHash: true, role: true },
  });

export const createAuthSession = (
  userId: number,
  tokenHash: string,
  expiresAt: Date,
) =>
  prisma.authSession.create({
    data: { userId, tokenHash, expiresAt },
  });

export const findAuthSession = (tokenHash: string) =>
  prisma.authSession.findUnique({
    where: { tokenHash },
    select: {
      expiresAt: true,
      user: { select: { id: true, email: true, role: true } },
    },
  });

export const deleteAuthSession = (tokenHash: string) =>
  prisma.authSession.deleteMany({ where: { tokenHash } });

export const deleteExpiredAuthSessions = () =>
  prisma.authSession.deleteMany({ where: { expiresAt: { lte: new Date() } } });

export const provisionFirstAdmin = (
  email: string,
  passwordHash: string,
) =>
  prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw<
      Array<{ locked: boolean }>
    >`SELECT pg_advisory_xact_lock(735126) IS NULL AS locked`;

    const adminCount = await transaction.user.count({
      where: { role: Role.ADMIN },
    });
    if (adminCount > 0) {
      throw new Error("An admin account already exists; refusing to provision another");
    }

    const existingUser = await transaction.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new Error("A user with this email already exists");
    }

    return transaction.user.create({
      data: { email, passwordHash, role: Role.ADMIN },
      select: { id: true, email: true, role: true },
    });
  });
