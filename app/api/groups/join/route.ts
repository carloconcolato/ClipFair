import { apiError } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { joinGroupByCode } from "@/lib/groups";
import { anonymizedIp, consumeRateLimit } from "@/lib/security";
import { groupJoinSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const user = await requireUser(request.headers);
    await consumeRateLimit(
      prisma,
      `group-code:${user.id}:${anonymizedIp(request)}`,
      { max: 8, windowMs: 10 * 60 * 1000 },
    );
    const { code } = groupJoinSchema.parse(await request.json());
    const result = await prisma.$transaction((tx) =>
      joinGroupByCode(tx, code, user),
    );
    return Response.json(result);
  } catch (error) {
    return apiError(error);
  }
}
