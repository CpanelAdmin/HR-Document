BEGIN;
ALTER TABLE "DocumentDraft" ADD COLUMN IF NOT EXISTS "IsChangeRequest" boolean NOT NULL DEFAULT false;
ALTER TABLE "DocumentDraft" ADD COLUMN IF NOT EXISTS "AppliedAt" timestamptz;
ALTER TABLE "DocumentDraft" ADD COLUMN IF NOT EXISTS "ChangeStatus" text NOT NULL DEFAULT 'waiting';
ALTER TABLE "IssuedDocument" ADD COLUMN IF NOT EXISTS "ChangeRequestId" uuid REFERENCES "DocumentDraft"("Id") ON DELETE RESTRICT;
CREATE UNIQUE INDEX IF NOT EXISTS "IX_IssuedDocument_ChangeRequestId_TemplateId" ON "IssuedDocument"("ChangeRequestId","TemplateId");
COMMIT;
