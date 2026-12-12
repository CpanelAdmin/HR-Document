BEGIN;
ALTER TABLE "ForeignWorkerProfile" ADD COLUMN IF NOT EXISTS "Positions" text[] NOT NULL DEFAULT '{}';
UPDATE "ForeignWorkerProfile" p SET "Positions"=array_remove(ARRAY[NULLIF(btrim(u."Position"),''),CASE WHEN p."IsTrainer" AND lower(btrim(u."Position")) NOT IN ('trainer','เทรนเนอร์') THEN 'เทรนเนอร์' END],NULL)
FROM "AspNetUsers" u WHERE u."Id"=p."EmployeeId" AND cardinality(p."Positions")=0 AND p."WorkerType"<>'thai';
COMMIT;
