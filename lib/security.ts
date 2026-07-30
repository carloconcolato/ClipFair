import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { AppError } from "@/lib/api";
import { groupCodeEncryptionKey } from "@/lib/auth";

const codeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const encryptionKey = createHash("sha256")
  .update(groupCodeEncryptionKey)
  .digest();

export function generateJoinCode() {
  const bytes = randomBytes(6);
  let suffix = "";
  for (const byte of bytes) suffix += codeAlphabet[byte % codeAlphabet.length];
  return `CF-${suffix}`;
}

export function normalizeJoinCode(code: string) {
  const suffix = code
    .trim()
    .toUpperCase()
    .replace(/^CF[-\s]?/, "")
    .replace(/[^A-Z0-9]/g, "");
  return `CF-${suffix}`;
}

export function secureHash(value: string) {
  return createHmac("sha256", encryptionKey).update(value).digest("hex");
}

export function encryptJoinCode(code: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
  const encrypted = Buffer.concat([
    cipher.update(code, "utf8"),
    cipher.final(),
  ]);
  return {
    encryptedCode: encrypted.toString("base64url"),
    encryptionIv: iv.toString("base64url"),
    encryptionTag: cipher.getAuthTag().toString("base64url"),
  };
}

export function decryptJoinCode(input: {
  encryptedCode: string;
  encryptionIv: string;
  encryptionTag: string;
}) {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey,
    Buffer.from(input.encryptionIv, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(input.encryptionTag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(input.encryptedCode, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

export function generateInviteToken() {
  return randomBytes(32).toString("base64url");
}

export function anonymizedIp(request: Request) {
  const raw =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  return createHash("sha256").update(raw).digest("hex").slice(0, 20);
}

export async function consumeRateLimit(
  db: PrismaClient,
  key: string,
  options: { max: number; windowMs: number },
) {
  const now = Date.now();
  await db.$transaction(async (tx) => {
    const existing = await tx.rateLimit.findUnique({ where: { key } });
    const lastRequest = existing ? Number(existing.lastRequest) : 0;
    if (!existing || now - lastRequest >= options.windowMs) {
      await tx.rateLimit.upsert({
        where: { key },
        create: { key, count: 1, lastRequest: BigInt(now) },
        update: { count: 1, lastRequest: BigInt(now) },
      });
      return;
    }
    if (existing.count >= options.max) {
      throw new AppError(
        "Zu viele Versuche. Bitte warte einen Moment und versuche es erneut.",
        429,
      );
    }
    await tx.rateLimit.update({
      where: { key },
      data: { count: { increment: 1 }, lastRequest: BigInt(now) },
    });
  });
}
