import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    const { group } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    const [memberships, games, sessions, activities, criticalActions] =
      await Promise.all([
        prisma.groupMembership.findMany({ where: { groupId } }),
        prisma.game.findMany({ where: { groupId } }),
        prisma.shootingSession.findMany({
          where: { groupId },
          include: {
            participants: true,
            clips: true,
          },
        }),
        prisma.activityLog.findMany({ where: { groupId } }),
        prisma.criticalActionRequest.findMany({
          where: { groupId },
          include: { approvals: true },
        }),
      ]);
    const body = JSON.stringify(
      {
        format: "clipfair-group-export",
        version: 1,
        exportedAt: new Date().toISOString(),
        group: {
          id: group.id,
          name: group.name,
          slug: group.slug,
          imageUrl: group.imageUrl,
          createdAt: group.createdAt,
        },
        memberships,
        games,
        sessions,
        activities,
        criticalActions,
      },
      null,
      2,
    );
    return new Response(body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="clipfair-${group.slug}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
