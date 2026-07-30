import { apiError, AppError } from "@/lib/api";
import { requireGroupMember } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { visibleJoinCode } from "@/lib/groups";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId } = await context.params;
    const { group } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    const joinCode = await prisma.groupJoinCode.findUnique({
      where: { groupId },
    });
    if (!joinCode) {
      throw new AppError(
        "Für diese migrierte Bestandsgruppe existiert noch kein Gruppencode.",
        409,
      );
    }
    return Response.json({
      id: group.id,
      name: group.name,
      slug: group.slug,
      imageUrl: group.imageUrl,
      joinCode: visibleJoinCode(joinCode),
      joinCodeVersion: joinCode.version,
      createdAt: group.createdAt,
    });
  } catch (error) {
    return apiError(error);
  }
}
