export type PersonStatistics = {
  sessions: number;
  entitlements: number;
  usableRecorded: number;
  editing: number;
  ready: number;
  published: number;
  missingRecordings: number;
  unpublishedUsable: number;
};

export type Person = {
  id: string;
  name: string;
  tiktokUsername: string | null;
  color: string;
  avatarUrl: string | null;
  notes: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  statistics?: PersonStatistics;
  participations?: Array<{
    id: string;
    sessionId: string;
    session: SessionView;
  }>;
  clips?: Clip[];
};

export type Game = {
  id: string;
  name: string;
  slug: string;
  description: string;
  rules: string;
  minPlayers: number;
  maxPlayers: number;
  duration: number;
  category: string;
  clipIdea: string;
  active: boolean;
  preinstalled: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { sessions: number };
};

export type ClipStatus =
  | "PLANNED"
  | "RECORDED"
  | "EDITING"
  | "READY"
  | "PUBLISHED"
  | "DISCARDED";

export type Clip = {
  id: string;
  sessionId: string;
  personId: string | null;
  round: number;
  sequence: number;
  title: string | null;
  contentNotes: string | null;
  hook: string | null;
  captionIdea: string | null;
  localFilename: string | null;
  status: ClipStatus;
  tiktokUrl: string | null;
  plannedPublishAt: string | null;
  publishedAt: string | null;
  discardReason: string | null;
  replacementForId: string | null;
  createdAt: string;
  updatedAt: string;
  canEdit?: boolean;
  person?: Person | null;
  session?: SessionView;
  replacementFor?: { id: string; sequence: number } | null;
  replacement?: { id: string; sequence: number; status: ClipStatus } | null;
};

export type ProgressPart = {
  complete: boolean;
  current: number;
  total: number;
};

export type SessionView = {
  id: string;
  title: string;
  date: string;
  gameId: string;
  notes: string | null;
  rounds: number;
  status:
    | "DRAFT"
    | "ACTIVE"
    | "RECORDING_COMPLETE"
    | "PUBLICATION_COMPLETE"
    | "ENDED"
    | "ARCHIVED";
  endedAt: string | null;
  archivedAt: string | null;
  autoArchiveAt: string | null;
  createdAt: string;
  updatedAt: string;
  game: Game;
  participants: Array<{
    id: string;
    personId: string;
    person: Person;
  }>;
  clips: Clip[];
  progress: {
    allocation: ProgressPart;
    recording: ProgressPart;
    publication: ProgressPart;
    fairness: {
      fair: boolean;
      unassigned: number;
      expectedPerPerson: number;
      activeCount: number;
      counts: Record<string, number>;
      deviations: string[];
    };
  };
  actions: {
    canStart: boolean;
    canAddRound: boolean;
    canRemoveRound: boolean;
    canReroll: boolean;
    canEditParticipants: boolean;
    structureLocked: boolean;
    canFinish: boolean;
    readOnly: boolean;
  };
};

export type DashboardData = {
  metrics: {
    activeSessions: number;
    openRecordings: number;
    readyToPost: number;
    problems: number;
  };
  sessions: SessionView[];
  problems: SessionView[];
  readyClips: Clip[];
  recentPublished: Clip[];
  nextPublish: Clip | null;
};
