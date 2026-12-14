-- Nullable: previous imports did not include these values.
BEGIN;
ALTER TABLE "MonthlyLateness" ADD COLUMN IF NOT EXISTS "AbsentDays" numeric NULL CHECK ("AbsentDays" >= 0 AND "AbsentDays" <= 31);
ALTER TABLE "MonthlyLateness" ADD COLUMN IF NOT EXISTS "SickDays" numeric NULL CHECK ("SickDays" >= 0 AND "SickDays" <= 31);
ALTER TABLE "MonthlyLateness" ADD COLUMN IF NOT EXISTS "PersonalDays" numeric NULL CHECK ("PersonalDays" >= 0 AND "PersonalDays" <= 31);
ALTER TABLE "MonthlyLateness" ADD COLUMN IF NOT EXISTS "VacationDays" numeric NULL CHECK ("VacationDays" >= 0 AND "VacationDays" <= 31);
ALTER TABLE "MonthlyLateness" ADD COLUMN IF NOT EXISTS "UnpaidDays" numeric NULL CHECK ("UnpaidDays" >= 0 AND "UnpaidDays" <= 31);
ALTER TABLE "MonthlyLateness" ADD COLUMN IF NOT EXISTS "OrdinationDays" numeric NULL CHECK ("OrdinationDays" >= 0 AND "OrdinationDays" <= 31);
COMMIT;
