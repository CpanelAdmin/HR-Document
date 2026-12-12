-- Retire only the previously seeded correction example. Preserve its files and history.
BEGIN;
INSERT INTO "DocumentReceiptEvent" ("Id","DocumentId","Status","Reason","ActorName","ActorId","RecordedAt","PayloadHash","CreatedAt","UpdatedAt")
SELECT 'e1de9086-f043-492d-81c1-3ed5a4321042'::uuid,"Id",'cancelled','ยกเลิกรายการตัวอย่างเมื่อเลิกใช้สถานะต้องแก้ไขเอกสาร','ระบบ','system',now(),'retire-correction-demo',now(),now()
FROM "IssuedDocument" WHERE "Id"='e1de9086-f043-492d-81c1-3ed5a4321002' AND "EmployeeCode"='DEMO-HR-001' AND "ReceiptStatus"='correction'
ON CONFLICT ("Id") DO NOTHING;
UPDATE "IssuedDocument" SET "ReceiptStatus"='cancelled',"ReceiptReason"='ยกเลิกรายการตัวอย่างเมื่อเลิกใช้สถานะต้องแก้ไขเอกสาร',"ReceiptAt"=now(),"UpdatedAt"=now()
WHERE "Id"='e1de9086-f043-492d-81c1-3ed5a4321002' AND "EmployeeCode"='DEMO-HR-001' AND "ReceiptStatus"='correction';
COMMIT;
