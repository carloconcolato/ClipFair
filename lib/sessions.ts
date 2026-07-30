import {
  Prisma,
  SessionStatus,
  type PrismaClient,
} from "@prisma/client";
import { AppError } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import {
  assessFairness,
  canRemoveLastRound,
  createFairRound,
  createFairRounds,
  deriveSessionStatus,
  getSessionProgress,
} from "@/lib/domain";

type DbClient = PrismaClient | Prisma.TransactionClient;

export const SESSION_AUTO_ARCHIVE_DAYS = 30;

export const sessionInclude = {
  game: true,
  createdBy: {
    select: { id: true, displayName: true },
  },
  participants: {
    include: { membership: true },
    orderBy: { createdAt: "asc" },
  },
  clips: {
    include: {
      membership: true,
      replacementFor: {
        select: { id: true, sequence: true },
      },
      replacement: {
        select: { id: true, sequence: true, status: true },
      },
    },
    orderBy: [{ round: "asc" }, { sequence: "asc" }],
  },
} satisfies Prisma.ShootingSessionInclude;

export type SessionWithRelations = Prisma.ShootingSessionGetPayload<{
  include: typeof sessionInclude;
}>;

function personView(membership: SessionWithRelations["participants"][number]["membership"]) {
  return {
    ...membership,
    name: membership.displayName,
    active: membership.status === "ACTIVE",
    notes: null,
    createdAt: membership.joinedAt,
    updatedAt: membership.leftAt ?? membership.joinedAt,
  };
}

function domainClips(session: SessionWithRelations) {
  return session.clips.map((clip) => ({
    id: clip.id,
    personId: clip.membershipId,
    round: clip.round,
    sequence: clip.sequence,
    status: clip.status,
  }));
}

export function getAutoArchiveAt(endedAt: Date | string | null) {
  if (!endedAt) return null;
  const date = new Date(endedAt);
  date.setUTCDate(date.getUTCDate() + SESSION_AUTO_ARCHIVE_DAYS);
  return date;
}

export function enrichSession(
  session: SessionWithRelations,
  viewerMembershipId?: string,
) {
  const membershipIds = session.participants.map(
    ({ membershipId }) => membershipId,
  );
  const clipsForDomain = domainClips(session);
  const progress = getSessionProgress(
    membershipIds,
    clipsForDomain,
    session.rounds,
  );
  const draft = session.status === SessionStatus.DRAFT;
  const readOnly =
    session.status === SessionStatus.ENDED ||
    session.status === SessionStatus.ARCHIVED;
  return {
    ...session,
    autoArchiveAt: getAutoArchiveAt(session.endedAt),
    participants: session.participants.map((participant) => ({
      ...participant,
      personId: participant.membershipId,
      person: personView(participant.membership),
    })),
    clips: session.clips.map((clip) => ({
      ...clip,
      personId: clip.membershipId,
      person: clip.membership ? personView(clip.membership) : null,
      canEdit:
        Boolean(viewerMembershipId) &&
        clip.membershipId === viewerMembershipId &&
        session.status !== SessionStatus.DRAFT &&
        !readOnly,
    })),
    progress,
    actions: {
      canStart: draft,
      canAddRound: draft,
      canRemoveRound:
        draft && canRemoveLastRound(clipsForDomain, session.rounds),
      canReroll: draft,
      canEditParticipants: draft,
      structureLocked: !draft,
      canFinish: Boolean(session.startedAt) && !readOnly,
      readOnly,
    },
  };
}

export async function archiveExpiredSessions(
  db: PrismaClient,
  groupId: string,
  now = new Date(),
) {
  const cutoff = new Date(now);
  cutoff.setUTCDate(cutoff.getUTCDate() - SESSION_AUTO_ARCHIVE_DAYS);

  return db.$transaction(async (tx) => {
    const candidates = await tx.shootingSession.findMany({
      where: {
        groupId,
        status: SessionStatus.ENDED,
        endedAt: { lte: cutoff },
      },
      select: { id: true, title: true },
    });
    let archivedCount = 0;
    for (const session of candidates) {
      const archived = await tx.shootingSession.updateMany({
        where: {
          id: session.id,
          groupId,
          status: SessionStatus.ENDED,
          endedAt: { lte: cutoff },
        },
        data: {
          status: SessionStatus.ARCHIVED,
          archivedAt: now,
        },
      });
      if (archived.count === 0) continue;
      archivedCount += 1;
      await logActivity(tx, {
        groupId,
        action: "SESSION_AUTO_ARCHIVED",
        entityType: "SESSION",
        entityId: session.id,
        description: `${session.title} wurde 30 Tage nach dem Beenden automatisch archiviert.`,
      });
    }
    return archivedCount;
  });
}

export async function getSessionOrThrow(
  db: DbClient,
  groupId: string,
  id: string,
) {
  const session = await db.shootingSession.findFirst({
    where: { id, groupId },
    include: sessionInclude,
  });
  if (!session) throw new AppError("Session nicht gefunden.", 404);
  return session;
}

export async function refreshSessionStatus(
  db: Prisma.TransactionClient,
  groupId: string,
  sessionId: string,
) {
  const session = await db.shootingSession.findFirst({
    where: { id: sessionId, groupId },
    select: {
      status: true,
      startedAt: true,
      archivedAt: true,
      clips: {
        select: {
          membershipId: true,
          round: true,
          sequence: true,
          status: true,
        },
      },
    },
  });
  if (!session) throw new AppError("Session nicht gefunden.", 404);
  if (
    session.status === SessionStatus.ENDED ||
    session.status === SessionStatus.ARCHIVED
  ) {
    return session;
  }
  if (session.status === SessionStatus.DRAFT && !session.startedAt) return session;
  const derived = deriveSessionStatus(
    session.clips.map((clip) => ({
      ...clip,
      personId: clip.membershipId,
    })),
    Boolean(session.archivedAt),
  );
  const status =
    derived === SessionStatus.DRAFT ? SessionStatus.ACTIVE : derived;
  return db.shootingSession.update({
    where: { id: sessionId },
    data: { status },
  });
}

export async function createSession(
  db: PrismaClient,
  input: {
    groupId: string;
    actorMembershipId: string;
    title: string;
    date: Date;
    gameId: string;
    notes: string | null;
    participantIds: string[];
    rounds: number;
  },
) {
  const participantIds = [...new Set(input.participantIds)];
  if (participantIds.length !== input.participantIds.length) {
    throw new AppError("Ein Mitglied wurde mehrfach ausgewählt.");
  }
  return db.$transaction(async (tx) => {
    const [game, memberships] = await Promise.all([
      tx.game.findFirst({
        where: { id: input.gameId, groupId: input.groupId, active: true },
      }),
      tx.groupMembership.findMany({
        where: {
          id: { in: participantIds },
          groupId: input.groupId,
          status: "ACTIVE",
        },
        select: { id: true },
      }),
    ]);
    if (!game) {
      throw new AppError("Das ausgewählte Spiel ist nicht verfügbar.", 404);
    }
    if (memberships.length !== participantIds.length) {
      throw new AppError(
        "Mindestens ein ausgewähltes Mitglied gehört nicht zu dieser Gruppe.",
      );
    }
    const session = await tx.shootingSession.create({
      data: {
        groupId: input.groupId,
        createdByMembershipId: input.actorMembershipId,
        title: input.title,
        date: input.date,
        gameId: input.gameId,
        notes: input.notes,
        rounds: input.rounds,
        participants: {
          create: participantIds.map((membershipId) => ({ membershipId })),
        },
      },
    });
    const clips = createFairRounds(participantIds, input.rounds);
    await tx.clip.createMany({
      data: clips.map((clip) => ({
        groupId: input.groupId,
        sessionId: session.id,
        membershipId: clip.personId,
        round: clip.round,
        sequence: clip.sequence,
        status: clip.status,
      })),
    });
    await logActivity(tx, {
      groupId: input.groupId,
      actorMembershipId: input.actorMembershipId,
      action: "SESSION_CREATED",
      entityType: "SESSION",
      entityId: session.id,
      description: `${session.title} wurde als Vorbereitung angelegt.`,
    });
    return enrichSession(
      await getSessionOrThrow(tx, input.groupId, session.id),
      input.actorMembershipId,
    );
  });
}

async function requireDraft(session: SessionWithRelations) {
  if (session.status !== SessionStatus.DRAFT) {
    throw new AppError(
      "Die Session-Struktur ist seit dem Start gesperrt. Für ein Zurücksetzen ist eine Gemeinschaftsfreigabe nötig.",
      409,
    );
  }
}

export async function startSession(
  db: PrismaClient,
  groupId: string,
  sessionId: string,
  actorMembershipId: string,
) {
  return db.$transaction(async (tx) => {
    const session = await getSessionOrThrow(tx, groupId, sessionId);
    await requireDraft(session);
    const updated = await tx.shootingSession.update({
      where: { id: sessionId },
      data: { status: SessionStatus.ACTIVE, startedAt: new Date() },
    });
    await logActivity(tx, {
      groupId,
      actorMembershipId,
      action: "SESSION_STARTED",
      entityType: "SESSION",
      entityId: sessionId,
      description: `${updated.title} wurde gestartet. Die Struktur ist jetzt gesperrt.`,
    });
    return enrichSession(
      await getSessionOrThrow(tx, groupId, sessionId),
      actorMembershipId,
    );
  });
}

export async function finishSession(
  db: PrismaClient,
  groupId: string,
  sessionId: string,
  actorMembershipId: string,
) {
  return db.$transaction(async (tx) => {
    const session = await getSessionOrThrow(tx, groupId, sessionId);
    if (!session.startedAt || session.status === SessionStatus.DRAFT) {
      throw new AppError(
        "Die Session muss zuerst gestartet werden, bevor sie beendet werden kann.",
        409,
      );
    }
    if (
      session.status === SessionStatus.ENDED ||
      session.status === SessionStatus.ARCHIVED
    ) {
      throw new AppError("Diese Session ist bereits beendet.", 409);
    }
    const updated = await tx.shootingSession.update({
      where: { id: sessionId },
      data: {
        status: SessionStatus.ENDED,
        endedAt: new Date(),
        archivedAt: null,
      },
    });
    await logActivity(tx, {
      groupId,
      actorMembershipId,
      action: "SESSION_ENDED",
      entityType: "SESSION",
      entityId: sessionId,
      description: `${updated.title} wurde beendet und ist jetzt schreibgeschützt.`,
    });
    return enrichSession(
      await getSessionOrThrow(tx, groupId, sessionId),
      actorMembershipId,
    );
  });
}

export async function addRound(
  db: PrismaClient,
  groupId: string,
  sessionId: string,
  actorMembershipId: string,
) {
  return db.$transaction(async (tx) => {
    const session = await getSessionOrThrow(tx, groupId, sessionId);
    await requireDraft(session);
    const nextRound = session.rounds + 1;
    const maxSequence = Math.max(
      0,
      ...session.clips.map((clip) => clip.sequence),
    );
    const clips = createFairRound(
      session.participants.map(({ membershipId }) => membershipId),
      nextRound,
      maxSequence + 1,
    );
    await tx.clip.createMany({
      data: clips.map((clip) => ({
        groupId,
        sessionId,
        membershipId: clip.personId,
        round: clip.round,
        sequence: clip.sequence,
        status: clip.status,
      })),
    });
    await tx.shootingSession.update({
      where: { id: sessionId },
      data: { rounds: nextRound },
    });
    await logActivity(tx, {
      groupId,
      actorMembershipId,
      action: "ROUND_ADDED",
      entityType: "SESSION",
      entityId: sessionId,
      description: `Runde ${nextRound} wurde ergänzt.`,
    });
    return enrichSession(
      await getSessionOrThrow(tx, groupId, sessionId),
      actorMembershipId,
    );
  });
}

export async function removeLastRound(
  db: PrismaClient,
  groupId: string,
  sessionId: string,
  actorMembershipId: string,
) {
  return db.$transaction(async (tx) => {
    const session = await getSessionOrThrow(tx, groupId, sessionId);
    await requireDraft(session);
    if (!canRemoveLastRound(domainClips(session), session.rounds)) {
      throw new AppError(
        "Die letzte Runde kann nur entfernt werden, wenn alle ihre Clips noch geplant sind.",
      );
    }
    const removedRound = session.rounds;
    await tx.clip.deleteMany({
      where: { groupId, sessionId, round: removedRound },
    });
    await tx.shootingSession.update({
      where: { id: sessionId },
      data: { rounds: { decrement: 1 } },
    });
    await logActivity(tx, {
      groupId,
      actorMembershipId,
      action: "ROUND_REMOVED",
      entityType: "SESSION",
      entityId: sessionId,
      description: `Runde ${removedRound} wurde entfernt.`,
    });
    return enrichSession(
      await getSessionOrThrow(tx, groupId, sessionId),
      actorMembershipId,
    );
  });
}

export async function rerollSession(
  db: PrismaClient,
  groupId: string,
  sessionId: string,
  actorMembershipId: string,
) {
  return db.$transaction(async (tx) => {
    const session = await getSessionOrThrow(tx, groupId, sessionId);
    await requireDraft(session);
    const membershipIds = session.participants.map(
      ({ membershipId }) => membershipId,
    );
    for (let round = 1; round <= session.rounds; round += 1) {
      const roundClips = session.clips.filter((clip) => clip.round === round);
      const assignments = createFairRound(
        membershipIds,
        round,
        roundClips[0]?.sequence ?? 1,
      );
      await Promise.all(
        roundClips.map((clip, index) =>
          tx.clip.update({
            where: { id: clip.id },
            data: { membershipId: assignments[index].personId },
          }),
        ),
      );
    }
    await logActivity(tx, {
      groupId,
      actorMembershipId,
      action: "SESSION_REROLLED",
      entityType: "SESSION",
      entityId: sessionId,
      description: `Die faire Clip-Verteilung für ${session.title} wurde neu ausgelost.`,
    });
    return enrichSession(
      await getSessionOrThrow(tx, groupId, sessionId),
      actorMembershipId,
    );
  });
}

export async function swapAssignments(
  db: PrismaClient,
  groupId: string,
  sessionId: string,
  actorMembershipId: string,
  firstClipId: string,
  secondClipId: string,
) {
  return db.$transaction(async (tx) => {
    const session = await getSessionOrThrow(tx, groupId, sessionId);
    await requireDraft(session);
    const first = session.clips.find((clip) => clip.id === firstClipId);
    const second = session.clips.find((clip) => clip.id === secondClipId);
    if (
      !first ||
      !second ||
      first.status === "DISCARDED" ||
      second.status === "DISCARDED"
    ) {
      throw new AppError("Bitte zwei aktive Clips dieser Session auswählen.");
    }
    if (!first.membershipId || !second.membershipId) {
      throw new AppError("Unzugewiesene Clips können nicht getauscht werden.");
    }
    await tx.clip.update({
      where: { id: first.id },
      data: { membershipId: second.membershipId },
    });
    await tx.clip.update({
      where: { id: second.id },
      data: { membershipId: first.membershipId },
    });
    const updated = await getSessionOrThrow(tx, groupId, sessionId);
    const fairness = assessFairness(
      updated.participants.map(({ membershipId }) => membershipId),
      domainClips(updated),
      updated.rounds,
    );
    if (!fairness.fair) {
      throw new AppError("Der Tausch würde die faire Verteilung verletzen.");
    }
    await logActivity(tx, {
      groupId,
      actorMembershipId,
      action: "ASSIGNMENTS_SWAPPED",
      entityType: "SESSION",
      entityId: sessionId,
      description: `Zwei Clip-Zuteilungen in ${session.title} wurden getauscht.`,
    });
    return enrichSession(updated, actorMembershipId);
  });
}
