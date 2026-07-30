import { apiError } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { createGroup } from "@/lib/groups";
import { groupCreateSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const memberships = await prisma.groupMembership.findMany({
      where: { userId: user.id, status: "ACTIVE", group: { deletedAt: null } },
      include: {
        group: {
          include: {
            _count: { select: { memberships: { where: { status: "ACTIVE" } } } },
            sessions: { orderBy: { updatedAt: "desc" }, take: 1 },
            activities: { orderBy: { createdAt: "desc" }, take: 1 },
          },
        },
      },
      orderBy: { joinedAt: "desc" },
    });
    return Response.json(
      memberships.map(({ group, joinedAt }) => ({
        id: group.id,
        name: group.name,
        slug: group.slug,
        imageUrl: group.imageUrl,
        joinedAt,
        memberCount: group._count.memberships,
        lastSession: group.sessions[0] ?? null,
        lastActivity: group.activities[0] ?? null,
      })),
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const input = groupCreateSchema.parse(await request.json());
    const result = await prisma.$transaction((tx) =>
      createGroup(tx, { ...input, user }),
    );
    return Response.json(result, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
