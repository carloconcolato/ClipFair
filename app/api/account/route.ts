import { apiError } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { accountPatchSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    return Response.json(await requireUser(request.headers));
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const input = accountPatchSchema.parse(await request.json());
    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id: user.id },
        data: input,
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          tiktokUsername: true,
          color: true,
        },
      });
      await tx.groupMembership.updateMany({
        where: { userId: user.id, status: "ACTIVE" },
        data: {
          displayName: input.name,
          avatarUrl: input.image,
          tiktokUsername: input.tiktokUsername,
          color: input.color,
        },
      });
      return next;
    });
    return Response.json(updated);
  } catch (error) {
    return apiError(error);
  }
}
