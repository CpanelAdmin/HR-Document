BEGIN;
ALTER TABLE "IssuedDocument" ADD COLUMN IF NOT EXISTS "Source" text NOT NULL DEFAULT 'print';
ALTER TABLE "IssuedDocument" ADD COLUMN IF NOT EXISTS "CatalogId" uuid REFERENCES "DocumentCatalog"("Id") ON DELETE RESTRICT;
CREATE UNIQUE INDEX IF NOT EXISTS "IX_IssuedDocument_PendingCatalog" ON "IssuedDocument" ("EmployeeKey","CatalogId") WHERE "Source"='upload' AND "ReceiptStatus"='waiting';
COMMIT;
