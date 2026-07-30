import { apiError, AppError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getMemberDetail } from "@/lib/statistics";

type Context = { params: Promise<{ groupId: string; id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    await requireGroupMember(groupId, { requestHeaders: request.headers });
    const member = await getMemberDetail(prisma, groupId, id);
    if (!member) throw new AppError("Mitglied nicht gefunden.", 404);
    return Response.json(member);
  } catch (error) {
    return apiError(error);
  }
}
