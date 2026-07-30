import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => value || null);

const optionalUrl = z
  .union([z.url({ protocol: /^https?$/ }), z.literal(""), z.null()])
  .optional()
  .transform((value) => value || null);

export const personSchema = z.object({
  name: z.string().trim().min(1, "Bitte einen Namen eingeben.").max(80),
  tiktokUsername: optionalText(80),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Bitte eine gültige Profilfarbe wählen."),
  avatarUrl: optionalUrl,
  notes: optionalText(1000),
  active: z.boolean().optional().default(true),
});

export const gameSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    description: z.string().trim().min(10).max(500),
    rules: z.string().trim().min(20).max(3000),
    minPlayers: z.coerce.number().int().min(1).max(50),
    maxPlayers: z.coerce.number().int().min(1).max(50),
    duration: z.coerce.number().int().min(1).max(240),
    category: z.string().trim().min(2).max(80),
    clipIdea: z.string().trim().min(5).max(500),
    active: z.boolean().optional().default(true),
  })
  .refine((data) => data.maxPlayers >= data.minPlayers, {
    message:
      "Die maximale Spielerzahl muss mindestens so groß wie die minimale sein.",
    path: ["maxPlayers"],
  });

export const sessionSchema = z.object({
  title: z.string().trim().min(2).max(120),
  date: z.coerce.date(),
  gameId: z.string().cuid(),
  notes: optionalText(2000),
  participantIds: z.array(z.string().cuid()).min(1).max(50),
  rounds: z.coerce.number().int().min(1).max(20),
});

export const clipPatchSchema = z
  .object({
    status: z
      .enum([
        "PLANNED",
        "RECORDED",
        "EDITING",
        "READY",
        "PUBLISHED",
        "DISCARDED",
      ])
      .optional(),
    title: optionalText(120),
    contentNotes: optionalText(2000),
    hook: optionalText(500),
    captionIdea: optionalText(1000),
    localFilename: optionalText(255),
    tiktokUrl: optionalUrl,
    plannedPublishAt: z.coerce.date().optional().nullable(),
    publishedAt: z.coerce.date().optional().nullable(),
    discardReason: optionalText(1000),
  })
  .partial();

export const swapSchema = z
  .object({
    firstClipId: z.string().cuid(),
    secondClipId: z.string().cuid(),
  })
  .refine((data) => data.firstClipId !== data.secondClipId, {
    message: "Bitte zwei unterschiedliche Clips auswählen.",
  });

export const groupCreateSchema = z.object({
  name: z.string().trim().min(2, "Bitte einen Gruppennamen eingeben.").max(80),
  imageUrl: optionalUrl,
});

export const groupJoinSchema = z.object({
  code: z.string().trim().min(6).max(20),
});

export const inviteCreateSchema = z.object({
  expiresInHours: z.coerce.number().int().min(1).max(24 * 30).default(72),
  maxUses: z.coerce.number().int().min(1).max(100).default(1),
});

export const accountPatchSchema = z.object({
  name: z.string().trim().min(2).max(80),
  tiktokUsername: optionalText(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  image: optionalUrl,
});

export const criticalActionSchema = z.object({
  type: z.enum([
    "DELETE_GROUP",
    "DELETE_SESSION",
    "ROTATE_JOIN_CODE",
    "RESET_SESSION_TO_DRAFT",
    "RESET_SESSION_ASSIGNMENTS",
    "REMOVE_MEMBER",
    "RESTORE_SESSION",
  ]),
  targetId: z.string().min(1).max(200).optional().nullable(),
});
