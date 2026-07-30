import "server-only";

import { randomBytes } from "node:crypto";
import { MembershipStatus, type Prisma } from "@prisma/client";
import { AppError } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import {
  decryptJoinCode,
  encryptJoinCode,
  generateInviteToken,
  generateJoinCode,
  normalizeJoinCode,
  secureHash,
} from "@/lib/security";

type Transaction = Prisma.TransactionClient;

function slugify(name: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "gruppe"}-${randomBytes(3).toString("hex")}`;
}

function membershipSnapshot(user: {
  id: string;
  name: string;
  email: string;
  image: string | null;
  tiktokUsername: string | null;
  color: string;
}) {
  return {
    userId: user.id,
    displayName: user.name,
    email: user.email,
    avatarUrl: user.image,
    tiktokUsername: user.tiktokUsername,
    color: user.color,
    status: MembershipStatus.ACTIVE,
    leftAt: null,
  };
}

export function buildJoinCodeData(code = generateJoinCode()) {
  return {
    code,
    data: {
      codeHash: secureHash(normalizeJoinCode(code)),
      ...encryptJoinCode(code),
    },
  };
}

export async function createGroup(
  tx: Transaction,
  input: {
    name: string;
    imageUrl: string | null;
    user: Parameters<typeof membershipSnapshot>[0];
  },
) {
  const joinCode = buildJoinCodeData();
  const templates = await tx.gameTemplate.findMany({ orderBy: { name: "asc" } });
  if (templates.length !== 27) {
    throw new AppError(
      "Die Spielvorlagen sind unvollständig. Bitte führe zuerst den Datenbank-Seed aus.",
      503,
    );
  }
  const group = await tx.group.create({
    data: {
      name: input.name,
      slug: slugify(input.name),
      imageUrl: input.imageUrl,
      createdByUserId: input.user.id,
      memberships: {
        create: membershipSnapshot(input.user),
      },
      joinCode: { create: joinCode.data },
      games: {
        create: templates.map((template) => ({
          templateId: template.id,
          name: template.name,
          slug: template.slug,
          description: template.description,
          rules: template.rules,
          minPlayers: template.minPlayers,
          maxPlayers: template.maxPlayers,
          duration: template.duration,
          category: template.category,
          clipIdea: template.clipIdea,
          preinstalled: true,
        })),
      },
    },
    include: { memberships: true, _count: { select: { games: true } } },
  });
  await logActivity(tx, {
    groupId: group.id,
    actorMembershipId: group.memberships[0].id,
    action: "GROUP_CREATED",
    entityType: "GROUP",
    entityId: group.id,
    description: `${input.user.name} hat die Gruppe erstellt.`,
  });
  return { group, code: joinCode.code };
}

export async function addOrReactivateMembership(
  tx: Transaction,
  groupId: string,
  user: Parameters<typeof membershipSnapshot>[0],
  source: "Gruppencode" | "Einladungslink",
) {
  const existing = await tx.groupMembership.findFirst({
    where: { groupId, userId: user.id },
  });
  if (existing?.status === MembershipStatus.ACTIVE) return existing;
  const membership = existing
    ? await tx.groupMembership.update({
        where: { id: existing.id },
        data: { ...membershipSnapshot(user), joinedAt: new Date() },
      })
    : await tx.groupMembership.create({
        data: { groupId, ...membershipSnapshot(user) },
      });
  await logActivity(tx, {
    groupId,
    actorMembershipId: membership.id,
    action: "MEMBER_JOINED",
    entityType: "MEMBERSHIP",
    entityId: membership.id,
    description: `${membership.displayName} ist über ${source} beigetreten.`,
  });
  return membership;
}

export async function joinGroupByCode(
  tx: Transaction,
  rawCode: string,
  user: Parameters<typeof membershipSnapshot>[0],
) {
  const normalized = normalizeJoinCode(rawCode);
  const joinCode = await tx.groupJoinCode.findUnique({
    where: { codeHash: secureHash(normalized) },
    include: { group: true },
  });
  if (!joinCode || joinCode.group.deletedAt) {
    throw new AppError("Der Gruppencode ist ungültig.", 404);
  }
  const membership = await addOrReactivateMembership(
    tx,
    joinCode.groupId,
    user,
    "Gruppencode",
  );
  return { group: joinCode.group, membership };
}

export async function createInvite(
  tx: Transaction,
  input: {
    groupId: string;
    membershipId: string;
    expiresInHours: number;
    maxUses: number;
  },
) {
  const token = generateInviteToken();
  const invite = await tx.groupInvite.create({
    data: {
      groupId: input.groupId,
      createdByMembershipId: input.membershipId,
      tokenHash: secureHash(token),
      expiresAt: new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000),
      maxUses: input.maxUses,
    },
  });
  await logActivity(tx, {
    groupId: input.groupId,
    actorMembershipId: input.membershipId,
    action: "INVITE_CREATED",
    entityType: "INVITE",
    entityId: invite.id,
    description: `Ein Einladungslink wurde erstellt (maximal ${input.maxUses} Nutzung${input.maxUses === 1 ? "" : "en"}).`,
  });
  return { invite, token };
}

export async function acceptInvite(
  tx: Transaction,
  token: string,
  user: Parameters<typeof membershipSnapshot>[0],
) {
  const invite = await tx.groupInvite.findUnique({
    where: { tokenHash: secureHash(token) },
    include: { group: true },
  });
  if (
    !invite ||
    invite.revokedAt ||
    invite.group.deletedAt ||
    invite.expiresAt <= new Date() ||
    invite.usedCount >= invite.maxUses
  ) {
    throw new AppError(
      "Dieser Einladungslink ist ungültig oder abgelaufen.",
      410,
    );
  }
  const alreadyActive = await tx.groupMembership.findFirst({
    where: {
      groupId: invite.groupId,
      userId: user.id,
      status: MembershipStatus.ACTIVE,
    },
  });
  const membership = await addOrReactivateMembership(
    tx,
    invite.groupId,
    user,
    "Einladungslink",
  );
  if (!alreadyActive) {
    await tx.groupInvite.update({
      where: { id: invite.id },
      data: { usedCount: { increment: 1 } },
    });
  }
  return { group: invite.group, membership };
}

export function visibleJoinCode(joinCode: {
  encryptedCode: string;
  encryptionIv: string;
  encryptionTag: string;
}) {
  return decryptJoinCode(joinCode);
}
