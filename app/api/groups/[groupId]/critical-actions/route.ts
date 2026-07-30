import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { createCriticalAction } from "@/lib/critical-actions";
import { prisma } from "@/lib/db";
import { criticalActionSchema } from "@/lib/validation";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    await requireGroupMember(groupId, { requestHeaders: request.headers });
    await prisma.criticalActionRequest.updateMany({
      where: { groupId, status: "OPEN", expiresAt: { lte: new Date() } },
      data: { status: "EXPIRED" },
    });
    return Response.json(
      await prisma.criticalActionRequest.findMany({
        where: { groupId },
        include: {
          requestedBy: { select: { id: true, displayName: true } },
          approvals: {
            include: {
              membership: { select: { id: true, displayName: true } },
            },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        take: 100,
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
    const input = criticalActionSchema.parse(await request.json());
    const result = await prisma.$transaction((tx) =>
      createCriticalAction(tx, {
        groupId,
        membershipId: membership.id,
        type: input.type,
        targetId: input.targetId ?? null,
      }),
    );
    return Response.json(result, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
