-- CreateTable
CREATE TABLE "Person" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "tiktokUsername" TEXT,
    "color" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Game" (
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
    "active" BOOLEAN NOT NULL DEFAULT true,
    "preinstalled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ShootingSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "gameId" TEXT NOT NULL,
    "notes" TEXT,
    "rounds" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ShootingSession_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SessionParticipant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SessionParticipant_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ShootingSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SessionParticipant_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Clip" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "personId" TEXT,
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
    CONSTRAINT "Clip_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ShootingSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Clip_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Clip_replacementForId_fkey" FOREIGN KEY ("replacementForId") REFERENCES "Clip" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Person_active_name_idx" ON "Person"("active", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Game_slug_key" ON "Game"("slug");

-- CreateIndex
CREATE INDEX "Game_active_category_idx" ON "Game"("active", "category");

-- CreateIndex
CREATE INDEX "Game_name_idx" ON "Game"("name");

-- CreateIndex
CREATE INDEX "ShootingSession_status_date_idx" ON "ShootingSession"("status", "date");

-- CreateIndex
CREATE INDEX "ShootingSession_gameId_idx" ON "ShootingSession"("gameId");

-- CreateIndex
CREATE INDEX "SessionParticipant_personId_idx" ON "SessionParticipant"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "SessionParticipant_sessionId_personId_key" ON "SessionParticipant"("sessionId", "personId");

-- CreateIndex
CREATE UNIQUE INDEX "Clip_replacementForId_key" ON "Clip"("replacementForId");

-- CreateIndex
CREATE INDEX "Clip_sessionId_round_idx" ON "Clip"("sessionId", "round");

-- CreateIndex
CREATE INDEX "Clip_personId_status_idx" ON "Clip"("personId", "status");

-- CreateIndex
CREATE INDEX "Clip_plannedPublishAt_idx" ON "Clip"("plannedPublishAt");

-- CreateIndex
CREATE UNIQUE INDEX "Clip_sessionId_sequence_key" ON "Clip"("sessionId", "sequence");
