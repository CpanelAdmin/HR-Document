BEGIN;
CREATE TABLE IF NOT EXISTS "LeaveRecord" ("Id" uuid PRIMARY KEY,"EmployeeId" text NOT NULL REFERENCES "AspNetUsers"("Id"),"LeaveType" text NOT NULL,"Note" text NOT NULL,"StartDate" date NOT NULL,"EndDate" date NOT NULL,"TotalDays" numeric NOT NULL,"PayloadHash" text NOT NULL,"CreatedBy" text NOT NULL,"CreatedByName" text NOT NULL,"CreatedAt" timestamptz,"UpdatedAt" timestamptz);
CREATE INDEX IF NOT EXISTS "IX_LeaveRecord_EmployeeId" ON "LeaveRecord"("EmployeeId");
CREATE TABLE IF NOT EXISTS "LeaveDay" ("Id" uuid PRIMARY KEY,"LeaveRecordId" uuid NOT NULL REFERENCES "LeaveRecord"("Id"),"Date" date NOT NULL,"Kind" text NOT NULL CHECK ("Kind" IN ('full','morning','afternoon','holiday')),"Units" numeric NOT NULL CHECK ("Units" IN (0,0.5,1)),"CreatedAt" timestamptz,"UpdatedAt" timestamptz);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_LeaveDay_LeaveRecordId_Date" ON "LeaveDay"("LeaveRecordId","Date");
COMMIT;
