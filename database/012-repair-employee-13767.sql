BEGIN;
LOCK TABLE "AspNetUsers" IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO "AuditRecord" ("Id","EntityType","EntityId","Action","RecordedAt","ActorId","ActorName","Changes")
SELECT gen_random_uuid(),'AppUser',"Id",'update',now(),NULL,'ระบบ: แก้ไขรหัสพนักงานให้ตรงกับชื่อผู้ใช้',
jsonb_build_array(jsonb_build_object('field','EmployeeCode','oldValue',"EmployeeCode",'newValue','13767'))::text
FROM "AspNetUsers" WHERE "UserName"='13767' AND "EmployeeCode"='EMP-326B9F3BC5';
UPDATE "AspNetUsers" SET "EmployeeCode"='13767',"NormalizedUserName"='13767',"UpdatedAt"=now(),"ConcurrencyStamp"=gen_random_uuid()::text
WHERE "UserName"='13767' AND "EmployeeCode"='EMP-326B9F3BC5';
COMMIT;
