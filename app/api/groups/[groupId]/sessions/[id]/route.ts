import { SessionStatus } from "@prisma/client";
import { z } from "zod";
import { apiError, AppError } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { requireGroupMember } from "@/lib/authz";
import { createCriticalAction } from "@/lib/critical-actions";
import { prisma } from "@/lib/db";
import { createFairRounds } from "@/lib/domain";
import { enrichSession, getSessionOrThrow } from "@/lib/sessions";

const patchSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  date: z.coerce.date().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  gameId: z.string().cuid().optional(),
  archived: z.boolean().optional(),
  participantIds: z.array(z.string().cuid()).min(1).max(50).optional(),
  rounds: z.coerce.number().int().min(1).max(20).optional(),
});

type Context = { params: Promise<{ groupId: string; id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    return Response.json(
      enrichSession(
        await getSessionOrThrow(prisma, groupId, id),
        membership.id,
      ),
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    const input = patchSchema.parse(await request.json());
    const result = await prisma.$transaction(async (tx) => {
      const current = await getSessionOrThrow(tx, groupId, id);
      if (input.archived === false) {
        throw new AppError(
          "Das Reaktivieren einer archivierten Session benötigt eine Gemeinschaftsfreigabe.",
          409,
        );
      }
      const structureChanged =
        input.participantIds !== undefined ||
        input.rounds !== undefined ||
        input.gameId !== undefined ||
        input.title !== undefined ||
        input.date !== undefined ||
        input.notes !== undefined;
      if (structureChanged && current.status !== SessionStatus.DRAFT) {
        throw new AppError(
          "Die Session-Struktur ist seit dem Start gesperrt.",
          409,
        );
      }
      const participantIds = input.participantIds
        ? [...new Set(input.participantIds)]
        : current.participants.map(({ membershipId }) => membershipId);
      if (
        input.participantIds &&
        participantIds.length !== input.participantIds.length
      ) {
        throw new AppError("Ein Mitglied wurde mehrfach ausgewählt.");
      }
      const [memberCount, game] = await Promise.all([
        input.participantIds
          ? tx.groupMembership.count({
              where: {
                id: { in: participantIds },
                groupId,
                status: "ACTIVE",
              },
            })
          : Promise.resolve(participantIds.length),
        input.gameId
          ? tx.game.findFirst({
              where: { id: input.gameId, groupId, active: true },
            })
          : Promise.resolve(current.game),
      ]);
      if (memberCount !== participantIds.length) {
        throw new AppError(
          "Mindestens ein ausgewähltes Mitglied gehört nicht zu dieser Gruppe.",
        );
      }
      if (!game) throw new AppError("Spiel nicht gefunden.", 404);
      const allocationChanged =
        input.participantIds !== undefined || input.rounds !== undefined;
      const rounds = input.rounds ?? current.rounds;
      if (allocationChanged) {
        await tx.clip.deleteMany({ where: { groupId, sessionId: id } });
        await tx.sessionParticipant.deleteMany({ where: { sessionId: id } });
        await tx.sessionParticipant.createMany({
          data: participantIds.map((membershipId) => ({
            sessionId: id,
            membershipId,
          })),
        });
        await tx.clip.createMany({
          data: createFairRounds(participantIds, rounds).map((clip) => ({
            groupId,
            sessionId: id,
            membershipId: clip.personId,
            round: clip.round,
            sequence: clip.sequence,
            status: clip.status,
          })),
        });
      }
      await tx.shootingSession.update({
        where: { id },
        data: {
          title: input.title,
          date: input.date,
          notes: input.notes,
          gameId: input.gameId,
          rounds: allocationChanged ? rounds : undefined,
          archivedAt: input.archived ? new Date() : undefined,
          status: input.archived ? SessionStatus.ARCHIVED : undefined,
        },
      });
      await logActivity(tx, {
        groupId,
        actorMembershipId: membership.id,
        action: input.archived ? "SESSION_ARCHIVED" : "SESSION_UPDATED",
        entityType: "SESSION",
        entityId: id,
        description: input.archived
          ? `${current.title} wurde archiviert.`
          : `${current.title} wurde in der Vorbereitung aktualisiert.`,
      });
      return enrichSession(
        await getSessionOrThrow(tx, groupId, id),
        membership.id,
      );
    });
    return Response.json(result);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { groupId, id } = await context.params;
    const { membership } = await requireGroupMember(groupId, {
      requestHeaders: request.headers,
    });
    const result = await prisma.$transaction((tx) =>
      createCriticalAction(tx, {
        groupId,
        membershipId: membership.id,
        type: "DELETE_SESSION",
        targetId: id,
      }),
    );
    return Response.json(result, { status: 202 });
  } catch (error) {
    return apiError(error);
  }
}
