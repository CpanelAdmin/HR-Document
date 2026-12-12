BEGIN;
CREATE SEQUENCE IF NOT EXISTS document_number_seq;
CREATE TABLE IF NOT EXISTS "IssuedDocument" (
"Id" uuid PRIMARY KEY,"Number" text NOT NULL UNIQUE,"EmployeeKey" text NOT NULL REFERENCES "AspNetUsers"("Id") ON DELETE RESTRICT,"EmployeeCode" text NOT NULL,"EmployeeName" text NOT NULL,"Department" text NOT NULL,"TemplateId" uuid NOT NULL,"Title" text NOT NULL,"Category" text NOT NULL,"Kind" text NOT NULL,"OriginalData" bytea NOT NULL,"ContentHash" text NOT NULL,"PrintedAt" timestamptz NOT NULL,"LastPrintedAt" timestamptz NOT NULL,"PrintCount" integer NOT NULL,"CreatedBy" text NOT NULL,"StoredAt" timestamptz,"CreatedAt" timestamptz,"UpdatedAt" timestamptz);
CREATE INDEX IF NOT EXISTS "IX_IssuedDocument_EmployeeKey" ON "IssuedDocument"("EmployeeKey");
CREATE TABLE IF NOT EXISTS "DocumentReturnFile" ("Id" uuid PRIMARY KEY,"DocumentId" uuid NOT NULL REFERENCES "IssuedDocument"("Id") ON DELETE RESTRICT,"Name" text NOT NULL,"Data" bytea NOT NULL,"UploadedBy" text NOT NULL,"UploadedByName" text NOT NULL,"AddedAt" timestamptz NOT NULL,"CreatedAt" timestamptz,"UpdatedAt" timestamptz);
CREATE INDEX IF NOT EXISTS "IX_DocumentReturnFile_DocumentId" ON "DocumentReturnFile"("DocumentId");
CREATE TABLE IF NOT EXISTS "DocumentPrintEvent" ("Id" uuid PRIMARY KEY,"DocumentId" uuid NOT NULL REFERENCES "IssuedDocument"("Id") ON DELETE RESTRICT,"ActorId" text NOT NULL,"PrintedAt" timestamptz NOT NULL,"CreatedAt" timestamptz,"UpdatedAt" timestamptz);
CREATE INDEX IF NOT EXISTS "IX_DocumentPrintEvent_DocumentId" ON "DocumentPrintEvent"("DocumentId");
COMMIT;
