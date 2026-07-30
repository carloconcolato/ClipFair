import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { approveCriticalAction } from "@/lib/critical-actions";
import { prisma } from "@/lib/db";

type Context = {
  params: Promise<{ groupId: string; requestId: string }>;
};

export async function POST(request: Request, context: Context) {
  try {
    const { groupId, requestId } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    return Response.json(
      await prisma.$transaction((tx) =>
        approveCriticalAction(tx, {
          groupId,
          membershipId: membership.id,
          requestId,
        }),
      ),
    );
  } catch (error) {
    return apiError(error);
  }
}
