-- Reference data only. Does not create accounts or set passwords.
BEGIN;
INSERT INTO public."AspNetRoles" ("Id", "Name", "NormalizedName", "ConcurrencyStamp")
VALUES ('docflow-role-admin', 'Admin', 'ADMIN', 'docflow-role-admin-v1'),
       ('docflow-role-employee', 'Employee', 'EMPLOYEE', 'docflow-role-employee-v1')
ON CONFLICT ("NormalizedName") DO NOTHING;

INSERT INTO public."Departments" ("Name")
SELECT source.name
FROM (VALUES ('งานบุคคล'), ('เทคโนโลยีสารสนเทศ'), ('งานการเงิน'), ('งานธุรการ')) AS source(name)
WHERE NOT EXISTS (SELECT 1 FROM public."Departments" existing WHERE existing."Name" = source.name);
COMMIT;
