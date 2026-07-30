import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { swapAssignments } from "@/lib/sessions";
import { swapSchema } from "@/lib/validation";

type Context = { params: Promise<{ groupId: string; id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    const input = swapSchema.parse(await request.json());
    return Response.json(
      await swapAssignments(
        prisma,
        groupId,
        id,
        membership.id,
        input.firstClipId,
        input.secondClipId,
      ),
    );
  } catch (error) {
    return apiError(error);
  }
}
