# Account recovery

Login uses employeeId (case-insensitive) and password. UserName and EmployeeCode both store the employee code. The development administrator was changed using Identity to code ADMIN; bootstrap email and role are preserved.

Existing databases apply 010_account_recovery_requests.sql. New databases use the current 001 schema and 002 reference data. The 009 OTP table was created during development before the user changed the requirement; it is unused, no OTP endpoints or SMTP integration remain. It can be omitted when creating a schema from EF. Do not configure SMTP for this workflow.

Recovery asks for employee code, full name and registered email. Matching details create a pending request but do not authorize a password reset. Admin must verify identity separately, then approve with a new password or reject. The UI includes an explicit verification checkbox. Passwords are never saved in the request or audit log; Identity stores only password hashes. Review time and reviewer are recorded; old sessions are revoked after reset.

Test: node tests/account-recovery.test.cjs (local API/database required). Uses a generated dummy employee and the requested local administrator login.
