import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { createInvite } from "@/lib/groups";
import { inviteCreateSchema } from "@/lib/validation";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    await requireGroupMember(groupId, { requestHeaders: request.headers });
    return Response.json(
      await prisma.groupInvite.findMany({
        where: { groupId },
        select: {
          id: true,
          expiresAt: true,
          maxUses: true,
          usedCount: true,
          revokedAt: true,
          createdAt: true,
          createdBy: { select: { displayName: true } },
        },
        orderBy: { createdAt: "desc" },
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
    const input = inviteCreateSchema.parse(await request.json());
    const { invite, token } = await prisma.$transaction((tx) =>
      createInvite(tx, {
        groupId,
        membershipId: membership.id,
        ...input,
      }),
    );
    const origin = new URL(request.url).origin;
    return Response.json(
      { invite, url: `${origin}/invite/${token}` },
      { status: 201 },
    );
  } catch (error) {
    return apiError(error);
  }
}
