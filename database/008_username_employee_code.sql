BEGIN;
LOCK TABLE "AspNetUsers" IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM "AspNetUsers" WHERE btrim("EmployeeCode") = '') THEN
  RAISE EXCEPTION 'Employee code is missing; no accounts were changed';
 END IF;
 IF EXISTS (SELECT upper(btrim("EmployeeCode")) FROM "AspNetUsers" GROUP BY upper(btrim("EmployeeCode")) HAVING count(*) > 1) THEN
  RAISE EXCEPTION 'Employee codes collide after normalization; no accounts were changed';
 END IF;
END $$;
CREATE TEMP TABLE username_migration ON COMMIT DROP AS
 SELECT "Id", "EmployeeCode" FROM "AspNetUsers"
 WHERE "UserName" IS DISTINCT FROM "EmployeeCode" OR "NormalizedUserName" IS DISTINCT FROM upper("EmployeeCode");
INSERT INTO "AuditRecord" ("Id","EntityType","EntityId","Action","RecordedAt","ActorId","ActorName","Changes")
 SELECT gen_random_uuid(),'AppUser',u."Id",'update',now(),NULL,'ระบบ: เปลี่ยนชื่อผู้ใช้เป็นรหัสพนักงาน',
 jsonb_build_array(jsonb_build_object('field','UserName','oldValue',u."UserName",'newValue',u."EmployeeCode"))::text
 FROM "AspNetUsers" u JOIN username_migration m ON m."Id"=u."Id";
-- Clear normalized keys within this transaction to avoid transient collisions.
UPDATE "AspNetUsers" u SET "NormalizedUserName"=NULL FROM username_migration m WHERE m."Id"=u."Id";
UPDATE "AspNetUsers" u SET "UserName"=u."EmployeeCode", "NormalizedUserName"=upper(u."EmployeeCode"),
 "UpdatedAt"=now(), "ConcurrencyStamp"=gen_random_uuid()::text
 FROM username_migration m WHERE m."Id"=u."Id";
COMMIT;
