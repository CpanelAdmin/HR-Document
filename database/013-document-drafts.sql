BEGIN;
ALTER TABLE "Templates" ADD COLUMN IF NOT EXISTS "ChangeType" text NOT NULL DEFAULT 'general';
CREATE TABLE IF NOT EXISTS "DocumentDraft" ("Id" uuid PRIMARY KEY,"EmployeeId" text NOT NULL REFERENCES "AspNetUsers"("Id") ON DELETE RESTRICT,"CreatedBy" text NOT NULL,"Payload" text NOT NULL,"CreatedAt" timestamptz,"UpdatedAt" timestamptz);
CREATE INDEX IF NOT EXISTS "IX_DocumentDraft_CreatedBy" ON "DocumentDraft"("CreatedBy");
CREATE INDEX IF NOT EXISTS "IX_DocumentDraft_EmployeeId" ON "DocumentDraft"("EmployeeId");
COMMIT;
