import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { addRound, removeLastRound } from "@/lib/sessions";

type Context = { params: Promise<{ groupId: string; id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    return Response.json(
      await addRound(prisma, groupId, id, membership.id),
    );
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
    return Response.json(
      await removeLastRound(prisma, groupId, id, membership.id),
    );
  } catch (error) {
    return apiError(error);
  }
}
