export const CLIP_STATUSES = [
  "PLANNED",
  "RECORDED",
  "EDITING",
  "READY",
  "PUBLISHED",
  "DISCARDED",
] as const;

export type ClipStatusValue = (typeof CLIP_STATUSES)[number];

export type DomainClip = {
  id?: string;
  personId: string | null;
  round: number;
  sequence: number;
  status: ClipStatusValue;
};

export type GeneratedClip = {
  personId: string;
  round: number;
  sequence: number;
  status: "PLANNED";
};

export type RandomSource = () => number;

export function calculateTotalClips(
  participantCount: number,
  rounds: number,
) {
  if (!Number.isInteger(participantCount) || participantCount < 0) {
    throw new Error("Die Teilnehmerzahl muss eine nicht-negative ganze Zahl sein.");
  }
  if (!Number.isInteger(rounds) || rounds < 1) {
    throw new Error("Es ist mindestens eine Runde erforderlich.");
  }
  return participantCount * rounds;
}

export function shuffled<T>(values: readonly T[], random: RandomSource = Math.random) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

export function createFairRound(
  participantIds: readonly string[],
  round: number,
  sequenceStart: number,
  random: RandomSource = Math.random,
): GeneratedClip[] {
  if (participantIds.length === 0) {
    throw new Error("Eine Runde benötigt mindestens eine Person.");
  }
  if (new Set(participantIds).size !== participantIds.length) {
    throw new Error("Jede Person darf pro Runde nur einmal vorkommen.");
  }

  return shuffled(participantIds, random).map((personId, index) => ({
    personId,
    round,
    sequence: sequenceStart + index,
    status: "PLANNED",
  }));
}

export function createFairRounds(
  participantIds: readonly string[],
  rounds: number,
  random: RandomSource = Math.random,
) {
  const clips: GeneratedClip[] = [];
  for (let round = 1; round <= rounds; round += 1) {
    clips.push(
      ...createFairRound(participantIds, round, clips.length + 1, random),
    );
  }
  return clips;
}

export function activeClips(clips: readonly DomainClip[]) {
  return clips.filter((clip) => clip.status !== "DISCARDED");
}

export function assessFairness(
  participantIds: readonly string[],
  clips: readonly DomainClip[],
  expectedPerPerson: number,
) {
  const active = activeClips(clips);
  const counts = Object.fromEntries(
    participantIds.map((personId) => [personId, 0]),
  ) as Record<string, number>;
  let unassigned = 0;

  for (const clip of active) {
    if (!clip.personId || !(clip.personId in counts)) {
      unassigned += 1;
      continue;
    }
    counts[clip.personId] += 1;
  }

  const deviations = participantIds.filter(
    (personId) => counts[personId] !== expectedPerPerson,
  );

  return {
    fair: unassigned === 0 && deviations.length === 0,
    unassigned,
    expectedPerPerson,
    activeCount: active.length,
    counts,
    deviations,
  };
}

export function canRemoveLastRound(
  clips: readonly DomainClip[],
  rounds: number,
) {
  if (rounds <= 1) {
    return false;
  }
  const lastRound = clips.filter((clip) => clip.round === rounds);
  return (
    lastRound.length > 0 &&
    lastRound.every((clip) => clip.status === "PLANNED")
  );
}

export function canReroll(clips: readonly DomainClip[]) {
  return clips.length > 0 && clips.every((clip) => clip.status === "PLANNED");
}

export function getSessionProgress(
  participantIds: readonly string[],
  clips: readonly DomainClip[],
  rounds: number,
) {
  const active = activeClips(clips);
  const fairness = assessFairness(participantIds, clips, rounds);
  const usable = active.filter((clip) =>
    ["RECORDED", "EDITING", "READY", "PUBLISHED"].includes(clip.status),
  ).length;
  const published = active.filter((clip) => clip.status === "PUBLISHED").length;
  const total = active.length;

  return {
    allocation: {
      complete: fairness.fair,
      current: total - fairness.unassigned,
      total,
    },
    recording: {
      complete: total > 0 && usable === total,
      current: usable,
      total,
    },
    publication: {
      complete: total > 0 && published === total,
      current: published,
      total,
    },
    fairness,
  };
}

export function deriveSessionStatus(
  clips: readonly DomainClip[],
  archived: boolean,
) {
  if (archived) return "ARCHIVED" as const;
  const active = activeClips(clips);
  if (active.length > 0 && active.every((clip) => clip.status === "PUBLISHED")) {
    return "PUBLICATION_COMPLETE" as const;
  }
  if (
    active.length > 0 &&
    active.every((clip) =>
      ["RECORDED", "EDITING", "READY", "PUBLISHED"].includes(clip.status),
    )
  ) {
    return "RECORDING_COMPLETE" as const;
  }
  if (clips.some((clip) => clip.status !== "PLANNED")) {
    return "ACTIVE" as const;
  }
  return "DRAFT" as const;
}

export function getPersonStatistics(
  participantSessionIds: readonly string[],
  clips: readonly DomainClip[],
) {
  const active = activeClips(clips);
  const usable = active.filter((clip) =>
    ["RECORDED", "EDITING", "READY", "PUBLISHED"].includes(clip.status),
  );

  return {
    sessions: new Set(participantSessionIds).size,
    entitlements: active.length,
    usableRecorded: usable.length,
    editing: active.filter((clip) => clip.status === "EDITING").length,
    ready: active.filter((clip) => clip.status === "READY").length,
    published: active.filter((clip) => clip.status === "PUBLISHED").length,
    missingRecordings: active.filter((clip) => clip.status === "PLANNED").length,
    unpublishedUsable: usable.filter((clip) => clip.status !== "PUBLISHED").length,
  };
}
