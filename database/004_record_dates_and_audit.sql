BEGIN;
-- Historical creation dates are unknown: existing rows deliberately remain NULL.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['AspNetUsers','AspNetRoles','AspNetRoleClaims','AspNetUserClaims','AspNetUserLogins','AspNetUserRoles','AspNetUserTokens','Departments','Templates','EmploymentChanges'] LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN "CreatedAt" timestamptz NULL, ADD COLUMN "UpdatedAt" timestamptz NULL', t);
  END LOOP;
END $$;
CREATE TABLE "AuditRecord" (
 "Id" uuid PRIMARY KEY, "EntityType" text NOT NULL, "EntityId" text NOT NULL,
 "Action" text NOT NULL, "RecordedAt" timestamptz NOT NULL,
 "ActorId" text NULL, "ActorName" text NOT NULL, "Changes" text NOT NULL
);
CREATE INDEX "IX_AuditRecord_EntityType_EntityId_RecordedAt" ON "AuditRecord" ("EntityType", "EntityId", "RecordedAt");
UPDATE "EmploymentChanges" SET "CreatedAt" = "RecordedAt", "UpdatedAt" = "RecordedAt";
COMMIT;
