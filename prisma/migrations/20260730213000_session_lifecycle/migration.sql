-- AlterEnum
ALTER TYPE "SessionStatus" ADD VALUE 'ENDED';

-- AlterTable
ALTER TABLE "ShootingSession" ADD COLUMN "endedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "ShootingSession_groupId_status_endedAt_idx" ON "ShootingSession"("groupId", "status", "endedAt");
