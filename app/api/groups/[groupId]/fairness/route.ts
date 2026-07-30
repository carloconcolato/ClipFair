import { ClipStatus, SessionStatus } from "@prisma/client";
import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import {
  archiveExpiredSessions,
  enrichSession,
  sessionInclude,
} from "@/lib/sessions";
import { getMembersWithStatistics } from "@/lib/statistics";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    await archiveExpiredSessions(prisma, groupId);
    const [people, sessions, replacements] = await Promise.all([
      getMembersWithStatistics(prisma, groupId),
      prisma.shootingSession.findMany({
        where: {
          groupId,
          status: {
            notIn: [SessionStatus.ENDED, SessionStatus.ARCHIVED],
          },
        },
        include: sessionInclude,
        orderBy: { date: "desc" },
      }),
      prisma.clip.findMany({
        where: {
          groupId,
          replacementForId: { not: null },
          status: ClipStatus.PLANNED,
          session: {
            status: {
              notIn: [SessionStatus.ENDED, SessionStatus.ARCHIVED],
            },
          },
        },
        include: {
          membership: true,
          session: { include: { game: true } },
          replacementFor: true,
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    const enriched = sessions.map((session) =>
      enrichSession(session, membership.id),
    );
    return Response.json({
      people,
      replacements: replacements.map((clip) => ({
        ...clip,
        personId: clip.membershipId,
        person: clip.membership,
      })),
      missingRecordings: enriched.filter(
        (session) => !session.progress.recording.complete,
      ),
      incompletePublications: enriched.filter(
        (session) =>
          session.progress.recording.current > 0 &&
          !session.progress.publication.complete,
      ),
      unfairSessions: enriched.filter(
        (session) => !session.progress.allocation.complete,
      ),
    });
  } catch (error) {
    return apiError(error);
  }
}
