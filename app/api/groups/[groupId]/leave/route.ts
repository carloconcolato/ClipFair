import { apiError, AppError } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";

type Context = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    await prisma.$transaction(async (tx) => {
      const activeCount = await tx.groupMembership.count({
        where: { groupId, status: "ACTIVE" },
      });
      if (activeCount === 1) {
        throw new AppError(
          "Als letztes Mitglied kannst du die Gruppe nur über eine gemeinsame Löschanfrage schließen.",
          409,
        );
      }
      await logActivity(tx, {
        groupId,
        actorMembershipId: membership.id,
        action: "MEMBER_LEFT",
        entityType: "MEMBERSHIP",
        entityId: membership.id,
        description: `${membership.displayName} hat die Gruppe verlassen.`,
      });
      await tx.groupMembership.update({
        where: { id: membership.id },
        data: { status: "LEFT", leftAt: new Date() },
      });
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiError(error);
  }
}
