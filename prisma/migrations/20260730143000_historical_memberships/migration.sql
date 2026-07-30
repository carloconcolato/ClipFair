-- Legacy Person rows have no authenticated User and therefore cannot be
-- active voters. Keep them as historical memberships without losing links.
UPDATE "GroupMembership"
SET
    "status" = 'LEFT',
    "leftAt" = COALESCE("leftAt", CURRENT_TIMESTAMP)
WHERE
    "groupId" = 'legacy-clipfair-group'
    AND "userId" IS NULL
    AND "status" = 'ACTIVE';
