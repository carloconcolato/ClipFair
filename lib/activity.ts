import type { Prisma } from "@prisma/client";

type ActivityDb = Prisma.TransactionClient;

export async function logActivity(
  db: ActivityDb,
  input: {
    groupId: string;
    actorMembershipId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    description: string;
    metadata?: unknown;
  },
) {
  return db.activityLog.create({
    data: {
      groupId: input.groupId,
      actorMembershipId: input.actorMembershipId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      description: input.description,
      metadataJson:
        input.metadata === undefined ? null : JSON.stringify(input.metadata),
    },
  });
}
