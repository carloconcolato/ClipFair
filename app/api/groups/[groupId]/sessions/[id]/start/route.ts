import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { startSession } from "@/lib/sessions";

type Context = { params: Promise<{ groupId: string; id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    return Response.json(
      await startSession(prisma, groupId, id, membership.id),
    );
  } catch (error) {
    return apiError(error);
  }
}
