BEGIN;
ALTER TABLE "IssuedDocument" ADD COLUMN IF NOT EXISTS "ReceiptStatus" text NOT NULL DEFAULT 'waiting';
ALTER TABLE "IssuedDocument" ADD COLUMN IF NOT EXISTS "ReceiptReason" text NOT NULL DEFAULT '';
ALTER TABLE "IssuedDocument" ADD COLUMN IF NOT EXISTS "ReceiptAt" timestamptz;
-- Previously archived documents were accepted under the former import flow.
UPDATE "IssuedDocument" SET "ReceiptStatus"='signed',"ReceiptAt"="StoredAt" WHERE "StoredAt" IS NOT NULL AND "ReceiptStatus"='waiting';
CREATE TABLE IF NOT EXISTS "DocumentReceiptEvent" ("Id" uuid PRIMARY KEY,"DocumentId" uuid NOT NULL REFERENCES "IssuedDocument"("Id") ON DELETE RESTRICT,"Status" text NOT NULL,"Reason" text NOT NULL,"ActorName" text NOT NULL,"ActorId" text NOT NULL,"RecordedAt" timestamptz NOT NULL,"PayloadHash" text NOT NULL);
CREATE INDEX IF NOT EXISTS "IX_DocumentReceiptEvent_DocumentId" ON "DocumentReceiptEvent"("DocumentId");
ALTER TABLE "DocumentReceiptEvent" ADD COLUMN IF NOT EXISTS "CreatedAt" timestamptz;
ALTER TABLE "DocumentReceiptEvent" ADD COLUMN IF NOT EXISTS "UpdatedAt" timestamptz;
COMMIT;
