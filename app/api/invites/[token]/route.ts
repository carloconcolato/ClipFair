import { apiError, AppError } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { acceptInvite } from "@/lib/groups";
import { secureHash } from "@/lib/security";

type Context = { params: Promise<{ token: string }> };

export async function GET(request: Request, context: Context) {
  try {
    await requireUser(request.headers);
    const { token } = await context.params;
    const invite = await prisma.groupInvite.findUnique({
      where: { tokenHash: secureHash(token) },
      select: {
        expiresAt: true,
        maxUses: true,
        usedCount: true,
        revokedAt: true,
        group: { select: { name: true, imageUrl: true, deletedAt: true } },
      },
    });
    if (
      !invite ||
      invite.revokedAt ||
      invite.group.deletedAt ||
      invite.expiresAt <= new Date() ||
      invite.usedCount >= invite.maxUses
    ) {
      throw new AppError("Dieser Einladungslink ist ungültig oder abgelaufen.", 410);
    }
    return Response.json(invite);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const user = await requireUser(request.headers);
    const { token } = await context.params;
    const result = await prisma.$transaction((tx) =>
      acceptInvite(tx, token, user),
    );
    return Response.json(result);
  } catch (error) {
    return apiError(error);
  }
}
