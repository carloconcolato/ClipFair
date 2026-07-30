import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import {
  archiveExpiredSessions,
  createSession,
  enrichSession,
  sessionInclude,
} from "@/lib/sessions";
import { sessionSchema } from "@/lib/validation";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    await archiveExpiredSessions(prisma, groupId);
    const sessions = await prisma.shootingSession.findMany({
      where: { groupId },
      include: sessionInclude,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });
    return Response.json(
      sessions.map((session) => enrichSession(session, membership.id)),
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    const input = sessionSchema.parse(await request.json());
    return Response.json(
      await createSession(prisma, {
        groupId,
        actorMembershipId: membership.id,
        ...input,
      }),
      { status: 201 },
    );
  } catch (error) {
    return apiError(error);
  }
}
