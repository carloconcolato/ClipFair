import { ClipStatus, SessionStatus, type PrismaClient } from "@prisma/client";
import { AppError } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { refreshSessionStatus } from "@/lib/sessions";

type ClipPatch = {
  status?: ClipStatus;
  title?: string | null;
  contentNotes?: string | null;
  hook?: string | null;
  captionIdea?: string | null;
  localFilename?: string | null;
  tiktokUrl?: string | null;
  plannedPublishAt?: Date | null;
  publishedAt?: Date | null;
  discardReason?: string | null;
};

export async function updateClip(
  db: PrismaClient,
  groupId: string,
  actorMembershipId: string,
  clipId: string,
  input: ClipPatch,
) {
  return db.$transaction(async (tx) => {
    const clip = await tx.clip.findFirst({
      where: { id: clipId, groupId },
      include: {
        session: { select: { status: true, title: true } },
        replacement: true,
        membership: true,
      },
    });
    if (!clip) throw new AppError("Clip nicht gefunden.", 404);
    if (clip.membershipId !== actorMembershipId) {
      throw new AppError(
        "Du darfst ausschließlich deine eigenen Clipdaten verändern.",
        403,
      );
    }
    if (clip.session.status === SessionStatus.DRAFT) {
      throw new AppError(
        "Clipdaten können erst nach dem Start der Session bearbeitet werden.",
        409,
      );
    }
    if (
      clip.session.status === SessionStatus.ENDED ||
      clip.session.status === SessionStatus.ARCHIVED
    ) {
      throw new AppError(
        "Clips einer beendeten oder archivierten Session sind schreibgeschützt.",
        409,
      );
    }
    if (
      clip.status === ClipStatus.DISCARDED &&
      input.status &&
      input.status !== ClipStatus.DISCARDED
    ) {
      throw new AppError(
        "Verworfene Clips bleiben als Historie erhalten und können nicht reaktiviert werden.",
      );
    }

    let replacementId: string | null = null;
    if (
      input.status === ClipStatus.DISCARDED &&
      clip.status !== ClipStatus.DISCARDED
    ) {
      if (!clip.membershipId) {
        throw new AppError("Ein unzugewiesener Clip kann nicht ersetzt werden.");
      }
      const aggregate = await tx.clip.aggregate({
        where: { groupId, sessionId: clip.sessionId },
        _max: { sequence: true },
      });
      await tx.clip.update({
        where: { id: clipId },
        data: {
          status: ClipStatus.DISCARDED,
          discardReason: input.discardReason,
          publishedAt: null,
        },
      });
      const replacement = await tx.clip.create({
        data: {
          groupId,
          sessionId: clip.sessionId,
          membershipId: clip.membershipId,
          round: clip.round,
          sequence: (aggregate._max.sequence ?? 0) + 1,
          status: ClipStatus.PLANNED,
          replacementForId: clip.id,
          title: clip.title ? `Ersatz: ${clip.title}` : null,
        },
      });
      replacementId = replacement.id;
    } else {
      const data: ClipPatch = { ...input };
      if (input.status === ClipStatus.PUBLISHED && !input.publishedAt) {
        data.publishedAt = new Date();
      } else if (
        input.status &&
        input.status !== ClipStatus.PUBLISHED &&
        input.publishedAt === undefined
      ) {
        data.publishedAt = null;
      }
      await tx.clip.update({ where: { id: clipId }, data });
    }
    await refreshSessionStatus(tx, groupId, clip.sessionId);
    const action =
      input.status === ClipStatus.DISCARDED
        ? "CLIP_DISCARDED"
        : input.status === ClipStatus.PUBLISHED
          ? "CLIP_PUBLISHED"
          : input.status
            ? "CLIP_STATUS_CHANGED"
            : "CLIP_UPDATED";
    await logActivity(tx, {
      groupId,
      actorMembershipId,
      action,
      entityType: "CLIP",
      entityId: clip.id,
      description:
        input.status === ClipStatus.DISCARDED
          ? `Ein Clip in ${clip.session.title} wurde verworfen und ein Ersatzclip angelegt.`
          : `Der eigene Clip in ${clip.session.title} wurde aktualisiert.`,
      metadata: replacementId ? { replacementId } : undefined,
    });
    const updated = await tx.clip.findUniqueOrThrow({
      where: { id: clipId },
      include: { membership: true, replacement: true, replacementFor: true },
    });
    return {
      ...updated,
      personId: updated.membershipId,
      person: updated.membership
        ? {
            ...updated.membership,
            name: updated.membership.displayName,
            active: updated.membership.status === "ACTIVE",
          }
        : null,
    };
  });
}
