BEGIN;
CREATE TABLE IF NOT EXISTS "LeaveAttachment" ("Id" uuid PRIMARY KEY,"LeaveRecordId" uuid NOT NULL REFERENCES "LeaveRecord"("Id"),"Name" text NOT NULL,"ContentType" text NOT NULL,"Data" bytea NOT NULL,"UploadedBy" text NOT NULL,"CreatedAt" timestamptz,"UpdatedAt" timestamptz);
CREATE INDEX IF NOT EXISTS "IX_LeaveAttachment_LeaveRecordId" ON "LeaveAttachment"("LeaveRecordId");
COMMIT;
