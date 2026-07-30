import type { PrismaClient } from "@prisma/client";
import { getPersonStatistics } from "@/lib/domain";

export async function getMembersWithStatistics(
  db: PrismaClient,
  groupId: string,
) {
  const memberships = await db.groupMembership.findMany({
    where: { groupId },
    include: {
      participations: { select: { sessionId: true } },
      clips: {
        where: { groupId },
        select: {
          membershipId: true,
          round: true,
          sequence: true,
          status: true,
        },
      },
    },
    orderBy: [{ status: "asc" }, { displayName: "asc" }],
  });
  return memberships.map((membership) => {
    const statistics = getPersonStatistics(
      membership.participations.map((item) => item.sessionId),
      membership.clips.map((clip) => ({
        ...clip,
        personId: clip.membershipId,
      })),
    );
    return {
      ...membership,
      name: membership.displayName,
      active: membership.status === "ACTIVE",
      avatarUrl: membership.avatarUrl,
      notes: null,
      createdAt: membership.joinedAt,
      updatedAt: membership.leftAt ?? membership.joinedAt,
      statistics,
      fulfillmentRate:
        statistics.entitlements === 0
          ? 0
          : statistics.published / statistics.entitlements,
    };
  });
}

export async function getMemberDetail(
  db: PrismaClient,
  groupId: string,
  membershipId: string,
) {
  const members = await getMembersWithStatistics(db, groupId);
  const member = members.find((item) => item.id === membershipId);
  if (!member) return null;
  const [participations, clips] = await Promise.all([
    db.sessionParticipant.findMany({
      where: { membershipId, session: { groupId } },
      include: {
        session: {
          include: { game: true },
        },
      },
      orderBy: { session: { date: "desc" } },
    }),
    db.clip.findMany({
      where: { membershipId, groupId },
      include: {
        session: { include: { game: true } },
        replacementFor: { select: { id: true, sequence: true } },
        replacement: { select: { id: true, sequence: true, status: true } },
      },
      orderBy: [{ session: { date: "desc" } }, { sequence: "asc" }],
    }),
  ]);
  return {
    ...member,
    participations,
    clips: clips.map((clip) => ({ ...clip, personId: clip.membershipId })),
  };
}
