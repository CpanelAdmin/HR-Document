BEGIN;
CREATE UNIQUE INDEX "IX_AspNetUsers_EmployeeCode" ON "AspNetUsers" ("EmployeeCode");
COMMIT;
