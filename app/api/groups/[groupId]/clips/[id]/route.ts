import { apiError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { updateClip } from "@/lib/clips";
import { prisma } from "@/lib/db";
import { clipPatchSchema } from "@/lib/validation";

type Context = { params: Promise<{ groupId: string; id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    const input = clipPatchSchema.parse(await request.json());
    return Response.json(
      await updateClip(prisma, groupId, membership.id, id, input),
    );
  } catch (error) {
    return apiError(error);
  }
}
