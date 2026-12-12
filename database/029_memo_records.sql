BEGIN;
CREATE TABLE IF NOT EXISTS "MemoTopic" (
 "Id" integer PRIMARY KEY, "Name" text NOT NULL, "PositiveExample" text NOT NULL, "NegativeExample" text NOT NULL, "EvaluationTopics" text NOT NULL);
INSERT INTO "MemoTopic" ("Id","Name","PositiveExample","NegativeExample","EvaluationTopics") VALUES
(1,'การทำงานร่วมกับผู้อื่น','ช่วยเพื่อนเคลียร์งานด่วน','ทะเลาะกับเพื่อนร่วมงาน','1. มนุษยสัมพันธ์'),
(2,'ความซื่อสัตย์','เก็บของได้แล้วส่งคืน','แจ้งข้อมูลเท็จ','2. ความน่าเชื่อถือ|10. รักษาผลประโยชน์บริษัท'),
(3,'คุณภาพงาน','งานไม่มีของเสียทั้งเดือน','ทำงานผิดซ้ำ ของเสียสูง','3. คุณภาพงาน|4. ความสามารถในงาน'),
(4,'ความรู้และการสอนงาน','สอนน้องใหม่จนทำงานเองได้','ไม่รู้ขั้นตอนงานของตัวเอง','5. ความรู้ในงาน'),
(5,'ความคิดปรับปรุงงาน','เสนอวิธีลดเวลาทำงาน','','6. ความคิดริเริ่ม'),
(6,'ความขยันและความรับผิดชอบ','อาสาทำ OT ช่วยงานด่วน','อู้งาน ส่งงานช้า','7. ความขยันขันแข็ง'),
(7,'ระเบียบวินัย','ปฏิบัติตามกฎเป็นตัวอย่าง','ไม่ใส่อุปกรณ์เซฟตี้ เล่นโทรศัพท์','8. ระเบียบวินัย'),
(8,'การดูแลทรัพย์สินบริษัท','แจ้งเครื่องจักรผิดปกติก่อนเสีย','ทำอุปกรณ์เสียหายจากความประมาท','9. ดูแลทรัพย์สิน')
ON CONFLICT ("Id") DO NOTHING;
CREATE TABLE IF NOT EXISTS "MemoRecord" (
 "Id" uuid PRIMARY KEY, "EmployeeId" text NOT NULL REFERENCES "AspNetUsers"("Id"),
 "Date" text NOT NULL, "Kind" text NOT NULL CHECK ("Kind" IN ('positive','negative')),
 "TopicId" integer NOT NULL REFERENCES "MemoTopic"("Id"), "Details" text NOT NULL,
 "Department" text NOT NULL, "RecordedBy" text NOT NULL, "RecordedByName" text NOT NULL,
 "Version" integer NOT NULL DEFAULT 1, "CreatedAt" timestamptz, "UpdatedAt" timestamptz);
CREATE INDEX IF NOT EXISTS "IX_MemoRecord_EmployeeId_Date" ON "MemoRecord" ("EmployeeId","Date");
COMMIT;
