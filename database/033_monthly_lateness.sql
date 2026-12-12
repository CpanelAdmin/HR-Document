BEGIN;
CREATE TABLE IF NOT EXISTS "MonthlyLatenessImport" (
 "Month" text PRIMARY KEY CHECK("Month" ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'), "FileName" text NOT NULL,"Version" integer NOT NULL,"ImportedBy" text NOT NULL,"ImportedByName" text NOT NULL,"CreatedAt" timestamptz,"UpdatedAt" timestamptz
);
CREATE TABLE IF NOT EXISTS "MonthlyLateness" (
 "Id" uuid PRIMARY KEY,"Month" text NOT NULL REFERENCES "MonthlyLatenessImport"("Month") ON DELETE RESTRICT,"EmployeeId" text NOT NULL REFERENCES "AspNetUsers"("Id") ON DELETE RESTRICT,
 "LateCount" integer NOT NULL CHECK("LateCount" BETWEEN 0 AND 31),"LateMinutes" integer NOT NULL CHECK("LateMinutes" BETWEEN 0 AND 44640),"CreatedAt" timestamptz,"UpdatedAt" timestamptz,UNIQUE("Month","EmployeeId"),CHECK(("LateCount"=0 AND "LateMinutes"=0) OR ("LateCount">0 AND "LateMinutes">="LateCount"))
);COMMIT;
