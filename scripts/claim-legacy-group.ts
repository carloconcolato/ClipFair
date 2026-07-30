import {
  createCipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";
import { createPrismaClient } from "../lib/prisma-client";

const prisma = createPrismaClient();
const email = process.env.LEGACY_CLAIM_EMAIL?.trim().toLowerCase();
const groupSlug = process.env.LEGACY_GROUP_SLUG || "clipfair-bestand";

function joinCodeRecord() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const random = randomBytes(6);
  let suffix = "";
  for (const byte of random) suffix += alphabet[byte % alphabet.length];
  const code = `CF-${suffix}`;
  const secret =
    process.env.GROUP_CODE_ENCRYPTION_KEY ||
    (process.env.NODE_ENV !== "production"
      ? "clipfair-local-development-only-group_code_encryption_key"
      : "");
  if (!secret) throw new Error("GROUP_CODE_ENCRYPTION_KEY fehlt.");
  const key = createHash("sha256").update(secret).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(code, "utf8"),
    cipher.final(),
  ]);
  return {
    codeHash: createHmac("sha256", key).update(code).digest("hex"),
    encryptedCode: encrypted.toString("base64url"),
    encryptionIv: iv.toString("base64url"),
    encryptionTag: cipher.getAuthTag().toString("base64url"),
  };
}

async function main() {
  if (!email) {
    throw new Error(
      "Setze LEGACY_CLAIM_EMAIL auf die E-Mail eines bereits registrierten Kontos.",
    );
  }
  const [user, group] = await Promise.all([
    prisma.user.findUnique({ where: { email } }),
    prisma.group.findUnique({ where: { slug: groupSlug } }),
  ]);
  if (!user) throw new Error("Das angegebene Konto wurde nicht gefunden.");
  if (!group) throw new Error("Die Bestandsgruppe wurde nicht gefunden.");

  await prisma.$transaction(async (tx) => {
    const membership = await tx.groupMembership.upsert({
      where: { groupId_userId: { groupId: group.id, userId: user.id } },
      create: {
        groupId: group.id,
        userId: user.id,
        displayName: user.name,
        email: user.email,
        tiktokUsername: user.tiktokUsername,
        color: user.color,
        avatarUrl: user.image,
      },
      update: {
        displayName: user.name,
        email: user.email,
        tiktokUsername: user.tiktokUsername,
        color: user.color,
        avatarUrl: user.image,
        status: "ACTIVE",
        joinedAt: new Date(),
        leftAt: null,
      },
    });
    await tx.group.update({
      where: { id: group.id },
      data: { createdByUserId: group.createdByUserId || user.id },
    });
    if (!(await tx.groupJoinCode.findUnique({ where: { groupId: group.id } }))) {
      await tx.groupJoinCode.create({
        data: { groupId: group.id, ...joinCodeRecord() },
      });
    }
    await tx.activityLog.create({
      data: {
        groupId: group.id,
        actorMembershipId: membership.id,
        action: "LEGACY_GROUP_CLAIMED",
        entityType: "GROUP",
        entityId: group.id,
        description: `${user.name} hat die migrierte Bestandsgruppe übernommen.`,
      },
    });
  });
  console.log(
    `Bestandsgruppe „${group.name}“ wurde dem Konto ${email} zugeordnet. Der Gruppencode ist nach der Anmeldung in den Gruppeneinstellungen sichtbar.`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : error);
    await prisma.$disconnect();
    process.exit(1);
  });
