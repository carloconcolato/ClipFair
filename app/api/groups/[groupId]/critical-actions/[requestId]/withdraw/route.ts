import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { withdrawCriticalAction } from "@/lib/critical-actions";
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
    await prisma.$transaction((tx) =>
      withdrawCriticalAction(tx, {
        groupId,
        membershipId: membership.id,
        requestId,
      }),
    );
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiError(error);
  }
}
