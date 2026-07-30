import { ClipStatus, SessionStatus } from "@prisma/client";
import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import {
  archiveExpiredSessions,
  enrichSession,
  sessionInclude,
} from "@/lib/sessions";

type Context = { params: Promise<{ groupId: string }> };

function clipView<T extends { membershipId: string | null; membership: unknown }>(
  clip: T,
) {
  return { ...clip, personId: clip.membershipId, person: clip.membership };
}

export async function GET(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    await archiveExpiredSessions(prisma, groupId);
    const groupScope = { groupId };
    const [sessions, readyClips, readyCount, recentPublished, nextPublish] =
      await Promise.all([
        prisma.shootingSession.findMany({
          where: {
            ...groupScope,
            status: {
              notIn: [SessionStatus.ENDED, SessionStatus.ARCHIVED],
            },
          },
          include: sessionInclude,
          orderBy: { date: "desc" },
        }),
        prisma.clip.findMany({
          where: {
            ...groupScope,
            status: ClipStatus.READY,
            session: {
              status: {
                notIn: [SessionStatus.ENDED, SessionStatus.ARCHIVED],
              },
            },
          },
          include: {
            membership: true,
            session: { include: { game: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 6,
        }),
        prisma.clip.count({
          where: {
            ...groupScope,
            status: ClipStatus.READY,
            session: {
              status: {
                notIn: [SessionStatus.ENDED, SessionStatus.ARCHIVED],
              },
            },
          },
        }),
        prisma.clip.findMany({
          where: { ...groupScope, status: ClipStatus.PUBLISHED },
          include: {
            membership: true,
            session: { include: { game: true } },
          },
          orderBy: { publishedAt: "desc" },
          take: 5,
        }),
        prisma.clip.findFirst({
          where: {
            ...groupScope,
            plannedPublishAt: { gte: new Date() },
            status: { notIn: [ClipStatus.PUBLISHED, ClipStatus.DISCARDED] },
            session: {
              status: {
                notIn: [SessionStatus.ENDED, SessionStatus.ARCHIVED],
              },
            },
          },
          include: {
            membership: true,
            session: { include: { game: true } },
          },
          orderBy: { plannedPublishAt: "asc" },
        }),
      ]);
    const enriched = sessions.map((session) =>
      enrichSession(session, membership.id),
    );
    return Response.json({
      metrics: {
        activeSessions: enriched.length,
        openRecordings: enriched.reduce(
          (sum, session) =>
            sum +
            session.clips.filter((clip) => clip.status === ClipStatus.PLANNED)
              .length,
          0,
        ),
        readyToPost: readyCount,
        problems: enriched.filter(
          (session) =>
            !session.progress.allocation.complete ||
            !session.progress.recording.complete,
        ).length,
      },
      sessions: enriched.slice(0, 6),
      problems: enriched
        .filter(
          (session) =>
            !session.progress.allocation.complete ||
            !session.progress.recording.complete,
        )
        .slice(0, 5),
      readyClips: readyClips.map(clipView),
      recentPublished: recentPublished.map(clipView),
      nextPublish: nextPublish ? clipView(nextPublish) : null,
    });
  } catch (error) {
    return apiError(error);
  }
}
