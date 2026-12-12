-- Existing Docflow databases: apply once before starting the updated API.
-- New empty databases use 001_schema.sql instead.
BEGIN;
ALTER TABLE public."AspNetUsers" ADD COLUMN IF NOT EXISTS "Salary" numeric(18,2);
ALTER TABLE public."AspNetUsers" ADD COLUMN IF NOT EXISTS "EmploymentVersion" integer NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS public."EmploymentChanges" (
    "Id" uuid PRIMARY KEY,
    "EmployeeId" text NOT NULL REFERENCES public."AspNetUsers"("Id") ON DELETE RESTRICT,
    "EmployeeCode" text NOT NULL,
    "EmployeeName" text NOT NULL,
    "OldDepartment" text NOT NULL,
    "NewDepartment" text NOT NULL,
    "OldPosition" text NOT NULL,
    "NewPosition" text NOT NULL,
    "OldSalary" numeric(18,2),
    "NewSalary" numeric(18,2),
    "EffectiveDate" date NOT NULL,
    "Reason" text NOT NULL,
    "RecordedAt" timestamp with time zone NOT NULL,
    "RecordedById" text NOT NULL,
    "RecordedByCode" text NOT NULL,
    "RecordedByName" text NOT NULL
);
CREATE INDEX IF NOT EXISTS "IX_EmploymentChanges_EmployeeId_EffectiveDate" ON public."EmploymentChanges"("EmployeeId", "EffectiveDate");
COMMIT;
