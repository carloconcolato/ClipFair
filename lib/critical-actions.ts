import "server-only";

import {
  CriticalActionStatus,
  CriticalActionType,
  MembershipStatus,
  SessionStatus,
  type Prisma,
} from "@prisma/client";
import { AppError } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { createFairRounds } from "@/lib/domain";
import { buildJoinCodeData } from "@/lib/groups";

type Transaction = Prisma.TransactionClient;

const descriptions: Record<CriticalActionType, string> = {
  DELETE_GROUP: "Gruppe endgültig löschen",
  DELETE_SESSION: "Session endgültig löschen",
  ROTATE_JOIN_CODE: "Gruppencode erneuern",
  RESET_SESSION_TO_DRAFT: "Session in die Vorbereitung zurücksetzen",
  RESET_SESSION_ASSIGNMENTS: "Verbindliche Clip-Verteilung zurücksetzen",
  REMOVE_MEMBER: "Mitglied aus der Gruppe entfernen",
  RESTORE_SESSION: "Archivierte Session in vergangene Sessions zurückholen",
};

function threshold(memberCount: number) {
  if (memberCount <= 1) return 1;
  return 2;
}

async function validateTarget(
  tx: Transaction,
  groupId: string,
  type: CriticalActionType,
  targetId: string | null,
  requesterMembershipId: string,
) {
  const targetsSession =
    type === CriticalActionType.DELETE_SESSION ||
    type === CriticalActionType.RESET_SESSION_TO_DRAFT ||
    type === CriticalActionType.RESET_SESSION_ASSIGNMENTS ||
    type === CriticalActionType.RESTORE_SESSION;
  if (targetsSession) {
    if (!targetId) throw new AppError("Bitte eine Session auswählen.");
    const session = await tx.shootingSession.findFirst({
      where: { id: targetId, groupId },
    });
    if (!session) throw new AppError("Session nicht gefunden.", 404);
    if (
      type === CriticalActionType.RESTORE_SESSION &&
      session.status !== SessionStatus.ARCHIVED
    ) {
      throw new AppError("Nur archivierte Sessions können reaktiviert werden.");
    }
    if (
      (type === CriticalActionType.RESET_SESSION_TO_DRAFT ||
        type === CriticalActionType.RESET_SESSION_ASSIGNMENTS) &&
      (session.status === SessionStatus.ENDED ||
        session.status === SessionStatus.ARCHIVED)
    ) {
      throw new AppError(
        "Beendete und archivierte Sessions sind dauerhaft schreibgeschützt.",
        409,
      );
    }
    if (
      (type === CriticalActionType.RESET_SESSION_TO_DRAFT ||
        type === CriticalActionType.RESET_SESSION_ASSIGNMENTS) &&
      session.status === SessionStatus.DRAFT
    ) {
      throw new AppError("Die Session befindet sich bereits in der Vorbereitung.");
    }
    return session.title;
  }
  if (type === CriticalActionType.REMOVE_MEMBER) {
    if (!targetId) throw new AppError("Bitte ein Mitglied auswählen.");
    if (targetId === requesterMembershipId) {
      throw new AppError(
        "Für den eigenen Austritt ist keine Gemeinschaftsfreigabe nötig.",
      );
    }
    const target = await tx.groupMembership.findFirst({
      where: { id: targetId, groupId, status: MembershipStatus.ACTIVE },
    });
    if (!target) throw new AppError("Mitglied nicht gefunden.", 404);
    return target.displayName;
  }
  return null;
}

async function approvalThreshold(
  tx: Transaction,
  groupId: string,
  type: CriticalActionType,
  targetId: string | null,
) {
  const eligibleCount = await tx.groupMembership.count({
    where: {
      groupId,
      status: MembershipStatus.ACTIVE,
      ...(type === CriticalActionType.REMOVE_MEMBER && targetId
        ? { id: { not: targetId } }
        : {}),
    },
  });
  if (eligibleCount < 1) {
    throw new AppError("Für diese Aktion gibt es keine bestätigungsberechtigte Person.");
  }
  return threshold(eligibleCount);
}

async function executeAction(
  tx: Transaction,
  request: {
    id: string;
    groupId: string;
    type: CriticalActionType;
    targetId: string | null;
    requestedByMembershipId: string;
  },
) {
  switch (request.type) {
    case CriticalActionType.DELETE_GROUP:
      await tx.group.update({
        where: { id: request.groupId },
        data: { deletedAt: new Date() },
      });
      break;
    case CriticalActionType.DELETE_SESSION:
      await tx.shootingSession.delete({
        where: { id: request.targetId! },
      });
      break;
    case CriticalActionType.ROTATE_JOIN_CODE: {
      const code = buildJoinCodeData();
      await tx.groupJoinCode.upsert({
        where: { groupId: request.groupId },
        create: { groupId: request.groupId, ...code.data },
        update: {
          ...code.data,
          version: { increment: 1 },
          rotatedAt: new Date(),
        },
      });
      break;
    }
    case CriticalActionType.RESET_SESSION_TO_DRAFT:
      await tx.shootingSession.update({
        where: { id: request.targetId! },
        data: {
          status: SessionStatus.DRAFT,
          startedAt: null,
          archivedAt: null,
        },
      });
      break;
    case CriticalActionType.RESET_SESSION_ASSIGNMENTS: {
      const session = await tx.shootingSession.findUniqueOrThrow({
        where: { id: request.targetId! },
        include: { participants: true },
      });
      const assignments = createFairRounds(
        session.participants.map((item) => item.membershipId),
        session.rounds,
      );
      await tx.clip.deleteMany({ where: { sessionId: session.id } });
      await tx.clip.createMany({
        data: assignments.map((clip) => ({
          groupId: request.groupId,
          sessionId: session.id,
          membershipId: clip.personId,
          round: clip.round,
          sequence: clip.sequence,
        })),
      });
      await tx.shootingSession.update({
        where: { id: session.id },
        data: {
          status: SessionStatus.DRAFT,
          startedAt: null,
          archivedAt: null,
        },
      });
      break;
    }
    case CriticalActionType.REMOVE_MEMBER:
      await tx.groupMembership.update({
        where: { id: request.targetId! },
        data: { status: MembershipStatus.REMOVED, leftAt: new Date() },
      });
      break;
    case CriticalActionType.RESTORE_SESSION:
      await tx.shootingSession.update({
        where: { id: request.targetId! },
        data: {
          status: SessionStatus.ENDED,
          endedAt: new Date(),
          archivedAt: null,
        },
      });
      break;
  }
  await tx.criticalActionRequest.update({
    where: { id: request.id },
    data: {
      status: CriticalActionStatus.COMPLETED,
      completedAt: new Date(),
    },
  });
  await logActivity(tx, {
    groupId: request.groupId,
    actorMembershipId: request.requestedByMembershipId,
    action: "CRITICAL_ACTION_COMPLETED",
    entityType: "CRITICAL_ACTION",
    entityId: request.id,
    description: `${descriptions[request.type]} wurde gemeinsam bestätigt und ausgeführt.`,
  });
}

export async function createCriticalAction(
  tx: Transaction,
  input: {
    groupId: string;
    membershipId: string;
    type: CriticalActionType;
    targetId: string | null;
  },
) {
  const targetName = await validateTarget(
    tx,
    input.groupId,
    input.type,
    input.targetId,
    input.membershipId,
  );
  const duplicate = await tx.criticalActionRequest.findFirst({
    where: {
      groupId: input.groupId,
      type: input.type,
      targetId: input.targetId,
      status: CriticalActionStatus.OPEN,
      expiresAt: { gt: new Date() },
    },
  });
  if (duplicate) {
    throw new AppError("Für diese Aktion ist bereits eine Anfrage offen.", 409);
  }
  const requiredApprovals = await approvalThreshold(
    tx,
    input.groupId,
    input.type,
    input.targetId,
  );
  const description = `${descriptions[input.type]}${targetName ? `: ${targetName}` : ""}`;
  const request = await tx.criticalActionRequest.create({
    data: {
      groupId: input.groupId,
      requestedByMembershipId: input.membershipId,
      type: input.type,
      targetId: input.targetId,
      description,
      requiredApprovals,
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      approvals: { create: { membershipId: input.membershipId } },
    },
    include: { approvals: true, requestedBy: true },
  });
  await logActivity(tx, {
    groupId: input.groupId,
    actorMembershipId: input.membershipId,
    action: "CRITICAL_ACTION_REQUESTED",
    entityType: "CRITICAL_ACTION",
    entityId: request.id,
    description: `${request.requestedBy.displayName} beantragt: ${description}.`,
  });
  if (requiredApprovals === 1) {
    await executeAction(tx, request);
    return tx.criticalActionRequest.findUniqueOrThrow({
      where: { id: request.id },
      include: {
        requestedBy: { select: { id: true, displayName: true } },
        approvals: {
          include: {
            membership: { select: { id: true, displayName: true } },
          },
        },
      },
    });
  }
  return request;
}

export async function approveCriticalAction(
  tx: Transaction,
  input: {
    groupId: string;
    membershipId: string;
    requestId: string;
  },
) {
  const request = await tx.criticalActionRequest.findFirst({
    where: { id: input.requestId, groupId: input.groupId },
    include: { approvals: true },
  });
  if (!request) throw new AppError("Anfrage nicht gefunden.", 404);
  if (request.status !== CriticalActionStatus.OPEN) {
    throw new AppError("Diese Anfrage ist nicht mehr offen.", 409);
  }
  if (request.expiresAt <= new Date()) {
    await tx.criticalActionRequest.update({
      where: { id: request.id },
      data: { status: CriticalActionStatus.EXPIRED },
    });
    throw new AppError("Diese Anfrage ist abgelaufen.", 410);
  }
  if (
    request.type === CriticalActionType.REMOVE_MEMBER &&
    request.targetId === input.membershipId
  ) {
    throw new AppError(
      "Die betroffene Person darf die eigene Entfernung nicht bestätigen.",
      403,
    );
  }
  await tx.criticalActionApproval.upsert({
    where: {
      requestId_membershipId: {
        requestId: request.id,
        membershipId: input.membershipId,
      },
    },
    create: {
      requestId: request.id,
      membershipId: input.membershipId,
    },
    update: {},
  });
  const approvalCount = await tx.criticalActionApproval.count({
    where: {
      requestId: request.id,
      membership: { status: MembershipStatus.ACTIVE },
    },
  });
  await logActivity(tx, {
    groupId: input.groupId,
    actorMembershipId: input.membershipId,
    action: "CRITICAL_ACTION_APPROVED",
    entityType: "CRITICAL_ACTION",
    entityId: request.id,
    description: `Die Gemeinschaftsaktion „${request.description}“ wurde bestätigt (${approvalCount}/${request.requiredApprovals}).`,
  });
  if (approvalCount >= request.requiredApprovals) {
    await executeAction(tx, request);
  }
  return tx.criticalActionRequest.findUniqueOrThrow({
    where: { id: request.id },
    include: {
      requestedBy: { select: { id: true, displayName: true } },
      approvals: {
        include: {
          membership: { select: { id: true, displayName: true } },
        },
      },
    },
  });
}

export async function withdrawCriticalAction(
  tx: Transaction,
  input: {
    groupId: string;
    membershipId: string;
    requestId: string;
  },
) {
  const request = await tx.criticalActionRequest.findFirst({
    where: { id: input.requestId, groupId: input.groupId },
  });
  if (!request) throw new AppError("Anfrage nicht gefunden.", 404);
  if (request.requestedByMembershipId !== input.membershipId) {
    throw new AppError("Nur die anfragende Person darf die Anfrage zurückziehen.", 403);
  }
  if (request.status !== CriticalActionStatus.OPEN) {
    throw new AppError("Diese Anfrage ist nicht mehr offen.", 409);
  }
  await tx.criticalActionRequest.update({
    where: { id: request.id },
    data: {
      status: CriticalActionStatus.WITHDRAWN,
      withdrawnAt: new Date(),
    },
  });
  await logActivity(tx, {
    groupId: input.groupId,
    actorMembershipId: input.membershipId,
    action: "CRITICAL_ACTION_WITHDRAWN",
    entityType: "CRITICAL_ACTION",
    entityId: request.id,
    description: `Die Anfrage „${request.description}“ wurde zurückgezogen.`,
  });
}
