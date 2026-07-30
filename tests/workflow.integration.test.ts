import {
  ClipStatus,
  CriticalActionStatus,
  CriticalActionType,
} from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auth } from "@/lib/auth";
import { requireUser } from "@/lib/authz";
import { updateClip } from "@/lib/clips";
import {
  approveCriticalAction,
  createCriticalAction,
} from "@/lib/critical-actions";
import {
  acceptInvite,
  createGroup,
  createInvite,
  joinGroupByCode,
} from "@/lib/groups";
import { prisma } from "@/lib/db";
import { consumeRateLimit } from "@/lib/security";
import {
  addRound,
  archiveExpiredSessions,
  createSession,
  finishSession,
  getSessionOrThrow,
  startSession,
} from "@/lib/sessions";
import { getMembersWithStatistics } from "@/lib/statistics";

const marker = `vitest-${Date.now()}`;
const password = "SehrSicher!234";
const userIds: string[] = [];
const groupIds: string[] = [];

type TestUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  tiktokUsername: string | null;
  color: string;
};

let users: TestUser[] = [];
let groupA: Awaited<ReturnType<typeof createGroup>>["group"];
let groupB: Awaited<ReturnType<typeof createGroup>>["group"];
let groupACode = "";
let groupBCode = "";
let memberA1 = "";
let memberA2 = "";
let memberA3 = "";
let memberB1 = "";

async function register(index: number): Promise<TestUser> {
  const email = `${marker}-${index}@example.test`;
  const result = await auth.api.signUpEmail({
    body: {
      name: `${marker} Mitglied ${index}`,
      email,
      password,
    },
  });
  userIds.push(result.user.id);
  return {
    id: result.user.id,
    name: result.user.name,
    email: result.user.email,
    image: result.user.image ?? null,
    tiktokUsername: null,
    color: "#22d3ee",
  };
}

beforeAll(async () => {
  expect(await prisma.gameTemplate.count()).toBe(27);
  users = await Promise.all([1, 2, 3, 4].map(register));
  const createdA = await prisma.$transaction((tx) =>
    createGroup(tx, {
      name: `${marker} Alpha`,
      imageUrl: null,
      user: users[0],
    }),
  );
  const createdB = await prisma.$transaction((tx) =>
    createGroup(tx, {
      name: `${marker} Beta`,
      imageUrl: null,
      user: users[1],
    }),
  );
  groupA = createdA.group;
  groupB = createdB.group;
  groupACode = createdA.code;
  groupBCode = createdB.code;
  groupIds.push(groupA.id, groupB.id);
  memberA1 = groupA.memberships[0].id;
  memberB1 = groupB.memberships[0].id;
});

afterAll(async () => {
  await prisma.rateLimit.deleteMany({
    where: { key: { startsWith: marker } },
  });
  await prisma.$transaction(async (tx) => {
    const groupFilter = { in: groupIds };
    await tx.criticalActionApproval.deleteMany({
      where: { request: { groupId: groupFilter } },
    });
    await tx.criticalActionRequest.deleteMany({
      where: { groupId: groupFilter },
    });
    await tx.activityLog.deleteMany({ where: { groupId: groupFilter } });
    await tx.groupInvite.deleteMany({ where: { groupId: groupFilter } });
    await tx.clip.deleteMany({ where: { groupId: groupFilter } });
    await tx.sessionParticipant.deleteMany({
      where: { session: { groupId: groupFilter } },
    });
    await tx.shootingSession.deleteMany({
      where: { groupId: groupFilter },
    });
    await tx.game.deleteMany({ where: { groupId: groupFilter } });
    await tx.groupJoinCode.deleteMany({ where: { groupId: groupFilter } });
    await tx.groupMembership.deleteMany({
      where: { groupId: groupFilter },
    });
    await tx.group.deleteMany({ where: { id: groupFilter } });
  });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe("Accounts und Zugriffsschutz", () => {
  it("registriert mit gehashtem Passwort und meldet per E-Mail an", async () => {
    const account = await prisma.account.findFirstOrThrow({
      where: { userId: users[0].id, providerId: "credential" },
    });
    expect(account.password).toBeTruthy();
    expect(account.password).not.toBe(password);

    const signedIn = await auth.api.signInEmail({
      body: { email: users[0].email, password },
    });
    expect(signedIn.user.id).toBe(users[0].id);
    await expect(
      auth.api.signInEmail({
        body: { email: users[0].email, password: "Falsch!234567" },
      }),
    ).rejects.toThrow();
  });

  it("weist einen Request ohne Session ab", async () => {
    await expect(requireUser(new Headers())).rejects.toMatchObject({
      status: 401,
    });
  });
});

describe("Gruppen, Codes, Einladungen und Mandantentrennung", () => {
  it("lässt einen Nutzer mehreren Gruppen beitreten", async () => {
    const joinedA = await prisma.$transaction((tx) =>
      joinGroupByCode(tx, groupACode, users[1]),
    );
    memberA2 = joinedA.membership.id;
    const joinedB = await prisma.$transaction((tx) =>
      joinGroupByCode(tx, groupBCode, users[0]),
    );
    expect(joinedB.membership.userId).toBe(users[0].id);
    expect(
      await prisma.groupMembership.count({
        where: { userId: users[0].id, status: "ACTIVE" },
      }),
    ).toBe(2);
  });

  it("akzeptiert nur gültige Gruppencodes und begrenzt Versuche", async () => {
    await expect(
      prisma.$transaction((tx) =>
        joinGroupByCode(tx, "CF-XXXXXX", users[2]),
      ),
    ).rejects.toThrow("ungültig");
    const key = `${marker}:code-attempt`;
    await consumeRateLimit(prisma, key, { max: 2, windowMs: 60_000 });
    await consumeRateLimit(prisma, key, { max: 2, windowMs: 60_000 });
    await expect(
      consumeRateLimit(prisma, key, { max: 2, windowMs: 60_000 }),
    ).rejects.toMatchObject({ status: 429 });
  });

  it("begrenzt Einladungslinks auf die vorgesehene Nutzung", async () => {
    const { token } = await prisma.$transaction((tx) =>
      createInvite(tx, {
        groupId: groupA.id,
        membershipId: memberA1,
        expiresInHours: 1,
        maxUses: 1,
      }),
    );
    const joined = await prisma.$transaction((tx) =>
      acceptInvite(tx, token, users[2]),
    );
    memberA3 = joined.membership.id;
    await expect(
      prisma.$transaction((tx) => acceptInvite(tx, token, users[3])),
    ).rejects.toThrow("ungültig oder abgelaufen");
  });

  it("kopiert 27 Spiele je Gruppe ohne gruppenübergreifende Änderungen", async () => {
    expect(await prisma.game.count({ where: { groupId: groupA.id } })).toBe(27);
    expect(await prisma.game.count({ where: { groupId: groupB.id } })).toBe(27);
    const alphaGame = await prisma.game.findFirstOrThrow({
      where: { groupId: groupA.id },
    });
    await prisma.game.update({
      where: { id: alphaGame.id },
      data: { name: `${marker} Nur Alpha` },
    });
    expect(
      await prisma.game.count({
        where: { groupId: groupB.id, name: `${marker} Nur Alpha` },
      }),
    ).toBe(0);
  });
});

describe("Sessions, persönliche Clips und Fairness", () => {
  let alphaSessionId = "";
  let betaSessionId = "";

  it("gibt allen Mitgliedern dasselbe Recht, Sessions zu erstellen", async () => {
    const alphaGame = await prisma.game.findFirstOrThrow({
      where: { groupId: groupA.id, active: true },
    });
    const betaGame = await prisma.game.findFirstOrThrow({
      where: { groupId: groupB.id, active: true },
    });
    const alpha = await createSession(prisma, {
      groupId: groupA.id,
      actorMembershipId: memberA2,
      title: `${marker} Alpha Session`,
      date: new Date(),
      gameId: alphaGame.id,
      notes: null,
      participantIds: [memberA1, memberA2, memberA3],
      rounds: 2,
    });
    const beta = await createSession(prisma, {
      groupId: groupB.id,
      actorMembershipId: memberB1,
      title: `${marker} Beta Session`,
      date: new Date(),
      gameId: betaGame.id,
      notes: null,
      participantIds: [memberB1],
      rounds: 1,
    });
    alphaSessionId = alpha.id;
    betaSessionId = beta.id;
    expect(alpha.progress.fairness.fair).toBe(true);
    expect(Object.values(alpha.progress.fairness.counts)).toEqual([2, 2, 2]);
  });

  it("verhindert Cross-Group-IDs und sperrt die Struktur beim Start", async () => {
    await expect(
      getSessionOrThrow(prisma, groupA.id, betaSessionId),
    ).rejects.toThrow("nicht gefunden");
    await startSession(prisma, groupA.id, alphaSessionId, memberA1);
    await expect(
      addRound(prisma, groupA.id, alphaSessionId, memberA2),
    ).rejects.toThrow("Struktur");
  });

  it("erlaubt nur dem Clip-Inhaber Änderungen und hält Ersatzclips bei ihm", async () => {
    const session = await getSessionOrThrow(
      prisma,
      groupA.id,
      alphaSessionId,
    );
    const ownClip = session.clips.find(
      (clip) => clip.membershipId === memberA1,
    )!;
    await expect(
      updateClip(
        prisma,
        groupA.id,
        memberA2,
        ownClip.id,
        { status: ClipStatus.RECORDED },
      ),
    ).rejects.toMatchObject({ status: 403 });
    await updateClip(prisma, groupA.id, memberA1, ownClip.id, {
      status: ClipStatus.DISCARDED,
      discardReason: "Test",
    });
    const after = await getSessionOrThrow(prisma, groupA.id, alphaSessionId);
    const replacement = after.clips.find(
      (clip) => clip.replacementForId === ownClip.id,
    );
    expect(replacement?.membershipId).toBe(memberA1);
  });

  it("berechnet gruppenweite Fairness auf Basis der Teilnahmen", async () => {
    const members = await getMembersWithStatistics(prisma, groupA.id);
    const participant = members.find((item) => item.id === memberA1)!;
    expect(participant.statistics.sessions).toBe(1);
    expect(participant.statistics.entitlements).toBe(2);
  });

  it("behält ausgetretene Mitglieder in historischen Sessions", async () => {
    await prisma.groupMembership.update({
      where: { id: memberA3 },
      data: { status: "LEFT", leftAt: new Date() },
    });
    const historical = await getSessionOrThrow(
      prisma,
      groupA.id,
      alphaSessionId,
    );
    expect(
      historical.participants.some(
        (participant) => participant.membershipId === memberA3,
      ),
    ).toBe(true);
  });

  it("beendet Sessions explizit und sperrt danach alle Clip-Änderungen", async () => {
    const ended = await finishSession(
      prisma,
      groupA.id,
      alphaSessionId,
      memberA1,
    );
    expect(ended.status).toBe("ENDED");
    expect(ended.endedAt).toBeTruthy();
    expect(ended.actions.readOnly).toBe(true);
    expect(ended.autoArchiveAt).toBeTruthy();

    const ownClip = ended.clips.find(
      (clip) =>
        clip.membershipId === memberA1 && clip.status !== ClipStatus.DISCARDED,
    )!;
    await expect(
      updateClip(prisma, groupA.id, memberA1, ownClip.id, {
        status: ClipStatus.READY,
      }),
    ).rejects.toThrow("schreibgeschützt");
  });

  it("archiviert beendete Sessions nach 30 Tagen automatisch", async () => {
    await startSession(prisma, groupB.id, betaSessionId, memberB1);
    await finishSession(prisma, groupB.id, betaSessionId, memberB1);
    await prisma.shootingSession.update({
      where: { id: betaSessionId },
      data: { endedAt: new Date("2026-01-01T00:00:00.000Z") },
    });

    expect(
      await archiveExpiredSessions(
        prisma,
        groupB.id,
        new Date("2026-02-01T00:00:00.000Z"),
      ),
    ).toBe(1);
    expect(
      (
        await prisma.shootingSession.findUniqueOrThrow({
          where: { id: betaSessionId },
        })
      ).status,
    ).toBe("ARCHIVED");
  });

  it("führt kritische Aktionen erst nach unterschiedlichen Bestätigungen aus", async () => {
    const request = await prisma.$transaction((tx) =>
      createCriticalAction(tx, {
        groupId: groupA.id,
        membershipId: memberA1,
        type: CriticalActionType.DELETE_SESSION,
        targetId: alphaSessionId,
      }),
    );
    expect(request.status).toBe(CriticalActionStatus.OPEN);
    expect(request.requiredApprovals).toBe(2);
    expect(
      await prisma.shootingSession.count({ where: { id: alphaSessionId } }),
    ).toBe(1);

    const duplicate = await prisma.$transaction((tx) =>
      approveCriticalAction(tx, {
        groupId: groupA.id,
        membershipId: memberA1,
        requestId: request.id,
      }),
    );
    expect(duplicate.approvals).toHaveLength(1);
    await prisma.$transaction((tx) =>
      approveCriticalAction(tx, {
        groupId: groupA.id,
        membershipId: memberA2,
        requestId: request.id,
      }),
    );
    expect(
      await prisma.shootingSession.count({ where: { id: alphaSessionId } }),
    ).toBe(0);
  });

  it("führt abgelaufene Anfragen nicht aus", async () => {
    const request = await prisma.criticalActionRequest.create({
      data: {
        groupId: groupB.id,
        requestedByMembershipId: memberB1,
        type: "ROTATE_JOIN_CODE",
        description: "Abgelaufener Test",
        requiredApprovals: 2,
        expiresAt: new Date(Date.now() - 1000),
        approvals: { create: { membershipId: memberB1 } },
      },
    });
    await expect(
      prisma.$transaction((tx) =>
        approveCriticalAction(tx, {
          groupId: groupB.id,
          membershipId: memberB1,
          requestId: request.id,
        }),
      ),
    ).rejects.toThrow("abgelaufen");
    expect(
      (
        await prisma.criticalActionRequest.findUniqueOrThrow({
          where: { id: request.id },
        })
      ).status,
    ).toBe("OPEN");
  });
});
