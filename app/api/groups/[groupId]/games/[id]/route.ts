import { apiError, AppError } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { gameSchema } from "@/lib/validation";

type Context = { params: Promise<{ groupId: string; id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    await requireGroupMember(groupId, { requestHeaders: request.headers });
    const game = await prisma.game.findFirst({
      where: { id, groupId },
      include: { _count: { select: { sessions: true } } },
    });
    if (!game) throw new AppError("Spiel nicht gefunden.", 404);
    return Response.json(game);
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    const current = await prisma.game.findFirst({ where: { id, groupId } });
    if (!current) throw new AppError("Spiel nicht gefunden.", 404);
    const input = gameSchema.parse({ ...current, ...(await request.json()) });
    const game = await prisma.$transaction(async (tx) => {
      const updated = await tx.game.update({ where: { id }, data: input });
      await logActivity(tx, {
        groupId,
        actorMembershipId: membership.id,
        action: "GAME_UPDATED",
        entityType: "GAME",
        entityId: id,
        description: `Das Spiel ${updated.name} wurde aktualisiert.`,
      });
      return updated;
    });
    return Response.json(game);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    const game = await prisma.game.findFirst({
      where: { id, groupId },
      include: { _count: { select: { sessions: true } } },
    });
    if (!game) throw new AppError("Spiel nicht gefunden.", 404);
    if (game.preinstalled) {
      throw new AppError(
        "Vorinstallierte Spiele können deaktiviert, aber nicht gelöscht werden.",
        409,
      );
    }
    if (game._count.sessions > 0) {
      throw new AppError(
        "Dieses Spiel wird in historischen Sessions verwendet und kann nur deaktiviert werden.",
        409,
      );
    }
    await prisma.$transaction(async (tx) => {
      await tx.game.delete({ where: { id } });
      await logActivity(tx, {
        groupId,
        actorMembershipId: membership.id,
        action: "GAME_DELETED",
        entityType: "GAME",
        entityId: id,
        description: `Das Spiel ${game.name} wurde gelöscht.`,
      });
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiError(error);
  }
}
