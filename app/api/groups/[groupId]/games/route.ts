import { apiError } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { gameSchema } from "@/lib/validation";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    await requireGroupMember(groupId, { requestHeaders: request.headers });
    return Response.json(
      await prisma.game.findMany({
        where: { groupId },
        include: { _count: { select: { sessions: true } } },
        orderBy: [{ active: "desc" }, { name: "asc" }],
      }),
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
    const input = gameSchema.parse(await request.json());
    const game = await prisma.$transaction(async (tx) => {
      const created = await tx.game.create({
        data: { groupId, ...input, preinstalled: false },
      });
      await logActivity(tx, {
        groupId,
        actorMembershipId: membership.id,
        action: "GAME_CREATED",
        entityType: "GAME",
        entityId: created.id,
        description: `Das Spiel ${created.name} wurde hinzugefügt.`,
      });
      return created;
    });
    return Response.json(game, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
