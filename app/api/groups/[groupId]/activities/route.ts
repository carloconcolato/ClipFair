import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    await requireGroupMember(groupId, { requestHeaders: request.headers });
    const url = new URL(request.url);
    const cursor = url.searchParams.get("cursor") || undefined;
    const activities = await prisma.activityLog.findMany({
      where: { groupId },
      include: { actor: { select: { displayName: true, color: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 51,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    return Response.json({
      items: activities.slice(0, 50),
      nextCursor: activities.length > 50 ? activities[49].id : null,
    });
  } catch (error) {
    return apiError(error);
  }
}
