PRAGMA foreign_keys=OFF;

ALTER TABLE "Person" RENAME TO "_LegacyPerson";
ALTER TABLE "Game" RENAME TO "_LegacyGame";
ALTER TABLE "ShootingSession" RENAME TO "_LegacyShootingSession";
ALTER TABLE "SessionParticipant" RENAME TO "_LegacySessionParticipant";
ALTER TABLE "Clip" RENAME TO "_LegacyClip";

CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "tiktokUsername" TEXT,
    "color" TEXT NOT NULL DEFAULT '#22d3ee',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "expiresAt" DATETIME NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "Account" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" DATETIME,
    "refreshTokenExpiresAt" DATETIME,
    "scope" TEXT,
    "password" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "Verification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "RateLimit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "lastRequest" BIGINT NOT NULL
);

CREATE TABLE "Group" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "imageUrl" TEXT,
    "createdByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME,
    CONSTRAINT "Group_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "GroupMembership" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "userId" TEXT,
    "displayName" TEXT NOT NULL,
    "email" TEXT,
    "tiktokUsername" TEXT,
    "color" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "joinedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" DATETIME,
    CONSTRAINT "GroupMembership_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GroupMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "GroupJoinCode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "encryptedCode" TEXT NOT NULL,
    "encryptionIv" TEXT NOT NULL,
    "encryptionTag" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rotatedAt" DATETIME,
    CONSTRAINT "GroupJoinCode_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "GroupInvite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdByMembershipId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "maxUses" INTEGER NOT NULL DEFAULT 1,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GroupInvite_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GroupInvite_createdByMembershipId_fkey" FOREIGN KEY ("createdByMembershipId") REFERENCES "GroupMembership" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "GameTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "rules" TEXT NOT NULL,
    "minPlayers" INTEGER NOT NULL,
    "maxPlayers" INTEGER NOT NULL,
    "duration" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "clipIdea" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "Game" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "templateId" TEXT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "rules" TEXT NOT NULL,
    "minPlayers" INTEGER NOT NULL,
    "maxPlayers" INTEGER NOT NULL,
    "duration" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "clipIdea" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "preinstalled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Game_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Game_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "GameTemplate" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "ShootingSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "gameId" TEXT NOT NULL,
    "createdByMembershipId" TEXT,
    "notes" TEXT,
    "rounds" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "startedAt" DATETIME,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ShootingSession_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ShootingSession_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ShootingSession_createdByMembershipId_fkey" FOREIGN KEY ("createdByMembershipId") REFERENCES "GroupMembership" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "SessionParticipant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SessionParticipant_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ShootingSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SessionParticipant_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "GroupMembership" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "Clip" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "membershipId" TEXT,
    "round" INTEGER NOT NULL,
    "sequence" INTEGER NOT NULL,
    "title" TEXT,
    "contentNotes" TEXT,
    "hook" TEXT,
    "captionIdea" TEXT,
    "localFilename" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "tiktokUrl" TEXT,
    "plannedPublishAt" DATETIME,
    "publishedAt" DATETIME,
    "discardReason" TEXT,
    "replacementForId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Clip_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Clip_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ShootingSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Clip_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "GroupMembership" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Clip_replacementForId_fkey" FOREIGN KEY ("replacementForId") REFERENCES "Clip" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "actorMembershipId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "description" TEXT NOT NULL,
    "metadataJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActivityLog_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ActivityLog_actorMembershipId_fkey" FOREIGN KEY ("actorMembershipId") REFERENCES "GroupMembership" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "CriticalActionRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "requestedByMembershipId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "targetId" TEXT,
    "description" TEXT NOT NULL,
    "payloadJson" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "requiredApprovals" INTEGER NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "completedAt" DATETIME,
    "withdrawnAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CriticalActionRequest_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CriticalActionRequest_requestedByMembershipId_fkey" FOREIGN KEY ("requestedByMembershipId") REFERENCES "GroupMembership" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "CriticalActionApproval" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestId" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CriticalActionApproval_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "CriticalActionRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CriticalActionApproval_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "GroupMembership" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "Group" ("id", "name", "slug", "createdAt", "updatedAt")
VALUES ('legacy-clipfair-group', 'ClipFair Bestand', 'clipfair-bestand', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "GroupMembership" (
    "id", "groupId", "displayName", "tiktokUsername", "color", "avatarUrl",
    "status", "joinedAt", "leftAt"
)
SELECT
    "id", 'legacy-clipfair-group', "name", "tiktokUsername", "color", "avatarUrl",
    CASE WHEN "active" = true THEN 'ACTIVE' ELSE 'LEFT' END,
    "createdAt", CASE WHEN "active" = true THEN NULL ELSE "updatedAt" END
FROM "_LegacyPerson";

INSERT INTO "Game" (
    "id", "groupId", "name", "slug", "description", "rules", "minPlayers",
    "maxPlayers", "duration", "category", "clipIdea", "active", "preinstalled",
    "createdAt", "updatedAt"
)
SELECT
    "id", 'legacy-clipfair-group', "name", "slug", "description", "rules",
    "minPlayers", "maxPlayers", "duration", "category", "clipIdea", "active",
    "preinstalled", "createdAt", "updatedAt"
FROM "_LegacyGame";

INSERT INTO "ShootingSession" (
    "id", "groupId", "title", "date", "gameId", "notes", "rounds", "status",
    "archivedAt", "createdAt", "updatedAt"
)
SELECT
    "id", 'legacy-clipfair-group', "title", "date", "gameId", "notes", "rounds",
    "status", "archivedAt", "createdAt", "updatedAt"
FROM "_LegacyShootingSession";

INSERT INTO "SessionParticipant" ("id", "sessionId", "membershipId", "createdAt")
SELECT "id", "sessionId", "personId", "createdAt"
FROM "_LegacySessionParticipant";

INSERT INTO "Clip" (
    "id", "groupId", "sessionId", "membershipId", "round", "sequence", "title",
    "contentNotes", "hook", "captionIdea", "localFilename", "status", "tiktokUrl",
    "plannedPublishAt", "publishedAt", "discardReason", "replacementForId",
    "createdAt", "updatedAt"
)
SELECT
    "id", 'legacy-clipfair-group', "sessionId", "personId", "round", "sequence",
    "title", "contentNotes", "hook", "captionIdea", "localFilename", "status",
    "tiktokUrl", "plannedPublishAt", "publishedAt", "discardReason",
    "replacementForId", "createdAt", "updatedAt"
FROM "_LegacyClip";

DROP TABLE "_LegacyPerson";
DROP TABLE "_LegacyGame";
DROP TABLE "_LegacyShootingSession";
DROP TABLE "_LegacySessionParticipant";
DROP TABLE "_LegacyClip";

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE UNIQUE INDEX "Account_providerId_accountId_key" ON "Account"("providerId", "accountId");
CREATE INDEX "Account_userId_idx" ON "Account"("userId");
CREATE INDEX "Verification_identifier_idx" ON "Verification"("identifier");
CREATE UNIQUE INDEX "RateLimit_key_key" ON "RateLimit"("key");
CREATE UNIQUE INDEX "Group_slug_key" ON "Group"("slug");
CREATE INDEX "Group_deletedAt_name_idx" ON "Group"("deletedAt", "name");
CREATE UNIQUE INDEX "GroupMembership_groupId_userId_key" ON "GroupMembership"("groupId", "userId");
CREATE INDEX "GroupMembership_groupId_status_displayName_idx" ON "GroupMembership"("groupId", "status", "displayName");
CREATE INDEX "GroupMembership_userId_status_idx" ON "GroupMembership"("userId", "status");
CREATE UNIQUE INDEX "GroupJoinCode_groupId_key" ON "GroupJoinCode"("groupId");
CREATE UNIQUE INDEX "GroupJoinCode_codeHash_key" ON "GroupJoinCode"("codeHash");
CREATE UNIQUE INDEX "GroupInvite_tokenHash_key" ON "GroupInvite"("tokenHash");
CREATE INDEX "GroupInvite_groupId_expiresAt_idx" ON "GroupInvite"("groupId", "expiresAt");
CREATE UNIQUE INDEX "GameTemplate_slug_key" ON "GameTemplate"("slug");
CREATE UNIQUE INDEX "Game_groupId_slug_key" ON "Game"("groupId", "slug");
CREATE INDEX "Game_groupId_active_category_idx" ON "Game"("groupId", "active", "category");
CREATE INDEX "Game_groupId_name_idx" ON "Game"("groupId", "name");
CREATE INDEX "ShootingSession_groupId_status_date_idx" ON "ShootingSession"("groupId", "status", "date");
CREATE INDEX "ShootingSession_groupId_gameId_idx" ON "ShootingSession"("groupId", "gameId");
CREATE UNIQUE INDEX "SessionParticipant_sessionId_membershipId_key" ON "SessionParticipant"("sessionId", "membershipId");
CREATE INDEX "SessionParticipant_membershipId_idx" ON "SessionParticipant"("membershipId");
CREATE UNIQUE INDEX "Clip_replacementForId_key" ON "Clip"("replacementForId");
CREATE UNIQUE INDEX "Clip_sessionId_sequence_key" ON "Clip"("sessionId", "sequence");
CREATE INDEX "Clip_groupId_sessionId_round_idx" ON "Clip"("groupId", "sessionId", "round");
CREATE INDEX "Clip_groupId_membershipId_status_idx" ON "Clip"("groupId", "membershipId", "status");
CREATE INDEX "Clip_groupId_plannedPublishAt_idx" ON "Clip"("groupId", "plannedPublishAt");
CREATE INDEX "ActivityLog_groupId_createdAt_idx" ON "ActivityLog"("groupId", "createdAt");
CREATE INDEX "ActivityLog_groupId_entityType_entityId_idx" ON "ActivityLog"("groupId", "entityType", "entityId");
CREATE INDEX "CriticalActionRequest_groupId_status_createdAt_idx" ON "CriticalActionRequest"("groupId", "status", "createdAt");
CREATE INDEX "CriticalActionRequest_groupId_type_targetId_status_idx" ON "CriticalActionRequest"("groupId", "type", "targetId", "status");
CREATE UNIQUE INDEX "CriticalActionApproval_requestId_membershipId_key" ON "CriticalActionApproval"("requestId", "membershipId");
CREATE INDEX "CriticalActionApproval_membershipId_idx" ON "CriticalActionApproval"("membershipId");

PRAGMA foreign_key_check;
PRAGMA foreign_keys=ON;
