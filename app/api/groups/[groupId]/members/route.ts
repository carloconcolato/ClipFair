import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    await requireGroupMember(groupId, { requestHeaders: request.headers });
    const members = await prisma.groupMembership.findMany({
      where: { groupId },
      select: {
        id: true,
        displayName: true,
        email: true,
        tiktokUsername: true,
        color: true,
        avatarUrl: true,
        status: true,
        joinedAt: true,
        leftAt: true,
        userId: true,
      },
      orderBy: [{ status: "asc" }, { displayName: "asc" }],
    });
    return Response.json(
      members.map((member) => ({
        ...member,
        name: member.displayName,
        active: member.status === "ACTIVE",
        notes: null,
        createdAt: member.joinedAt,
        updatedAt: member.leftAt ?? member.joinedAt,
      })),
    );
  } catch (error) {
    return apiError(error);
  }
}
