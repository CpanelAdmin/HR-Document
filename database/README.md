# Database SQL

- `001_schema.sql`: tables, indexes, identity sequences and constraints for a new EMPTY PostgreSQL database. Exported from the running application's schema. Not an incremental migration and not intended to be run over existing tables.
- `002_reference_data.sql`: Admin/Employee roles and initial departments. Safe to rerun; creates no accounts or passwords.

Create an empty database, connect to it in your SQL editor, then execute only 001_schema.sql and 002_reference_data.sql. With psql, use `-v ON_ERROR_STOP=1 -f database/001_schema.sql -f database/002_reference_data.sql` and supply your connection options. Set the API's `ConnectionStrings:Docflow` to that database before starting it. The schema does not include employee records, password hashes or uploaded documents.

Refresh the schema snapshot after model/schema changes using `./scripts/export-schema.ps1` from the project directory. This exports only structure from the project development database. Use reviewed EF migrations for future changes to databases containing data.

The schema snapshot now includes EmploymentChanges (10 application tables). The employment-history API integration test verifies persistence, before/after snapshots, validation and concurrent-edit conflicts against the development database.

Department autocomplete reads `Departments.Name`. Authenticated manager autocomplete reads distinct `AspNetUsers.FullName` and saved `AspNetUsers.Manager`, returning only names (up to 30 matches per query). Anonymous registration keeps manual manager entry; the manager lookup requires authentication. Values persist in `AspNetUsers.Department` and `AspNetUsers.Manager`; no additional schema change is required.

## Existing database upgrade: employment history

Run `003_employment_history.sql` once against an existing Docflow database before starting the updated API. It adds Salary and EmploymentVersion to AspNetUsers and creates EmploymentChanges without deleting employee data. New databases created from the current 001_schema.sql already include these changes; do not also run 003.

EmploymentChanges stores employee code/name, old/new department, position and salary, effective date, reason, recording time and the authenticated recorder's identity. Current employee values and the history entry commit in one transaction. Version checks prevent concurrent edits from overwriting each other. History has no edit/delete endpoint; corrections are new entries. Effective dates must be today or earlier and cannot precede the latest recorded effective date; future scheduling is not implemented.


## Record dates and audit

Existing databases: apply 004_record_dates_and_audit.sql after 003. The current 001 snapshot already includes both migrations; new databases use only 001 and 002. All ten existing application/Identity tables have nullable CreatedAt and UpdatedAt, assigned in UTC by server-side SaveChangesAsync for new writes. AuditRecord is append-only through the API and has RecordedAt. Existing unknown dates remain NULL; employment events reuse their reliable RecordedAt.

Business edits to employees, departments, templates and employment events record safe field-level before/after changes, action, actor and UTC time in the same transaction as the change. Passwords, tokens and binary template contents are excluded. History starts when this migration is installed; older edits cannot be reconstructed. Direct SQL changes outside the application do not use this application audit pipeline.


Existing databases: apply 005_employee_code_unique.sql after 004. Registration now requires employeeId (1–50 characters, trimmed and uppercased), stored as EmployeeCode. A unique database index prevents duplicate codes including concurrent registrations. Existing employee codes are preserved. The current 001 snapshot includes this index.


006_employee_management_roles.sql adds HR and EmployeeManager roles without assigning them to accounts. Startup also seeds these roles. Admin/HR/EmployeeManager authorize employee management; department names alone never grant access.


007_unique_email.sql makes EmailIndex unique on NormalizedEmail. Apply after previous migrations for existing databases; the current 001 snapshot includes this index. Registration checks email availability and returns email_taken on duplicate or concurrent conflicts. No existing email records are deleted or changed by this migration.


008_username_employee_code.sql updates existing UserName/NormalizedUserName from EmployeeCode, preserving EmployeeCode as its own column, logging the change and timestamp. It aborts on missing/colliding employee codes. Registration and bootstrap now assign UserName from the employee code. Email remains the login input and unique independently.


011_employee_personal_profile.sql adds title, English full name, gender, nationality, ethnicity, religion, national/tax IDs, marital status, children count, domicile, separate motorcycle/car licence numbers and expiry dates, and medical conditions. Thai full name, birth date, current address and email reuse existing fields. Age is computed from birth date at read time; it is not a stale stored number. Existing data remains intact. New optional fields default to blank or NULL. Profile and audit access remain limited to the employee and authorized employee managers.

019_employee_resignation_date.sql adds an optional resignation date.
020_employee_report_details.sql adds optional HR-maintained resignation compliance (compliant/noncompliant) and social security status (insured/uninsured). Blank means unspecified. Apply both to existing databases; the current 001 snapshot includes these columns.

023_foreign_worker_profiles.sql adds optional foreign-worker document profiles linked to employee records, including Passport, Work Permit, Visa, 90-day reports, TM30, MOU, E-WP references and document checklists. Apply to an existing local database with psql -h 127.0.0.1 -p 55439 -U docflow -d docflow -v ON_ERROR_STOP=1 -f database/023_foreign_worker_profiles.sql (supply password through PGPASSWORD or prompt). Local migration applied and API save/report verified. Other environments must apply this migration before running the new API. Demo seed is development-only: dotnet run --project api/Docflow.Api.csproj --no-launch-profile -- --seed-foreign-workers with ASPNETCORE_ENVIRONMENT=Development; it only creates MM-DEMO-001 through MM-DEMO-010 when missing, without login passwords. Real workbook rows are not imported.

024_mou_expiry.sql adds MouEnd. MOU status is derived in Bangkok time: expired only when expiry is before today. Blank expiry means unspecified. Existing status text is retained in the legacy column but is no longer used. Local applied; other environments must apply this script before updating the API.

025_document_catalog.sql adds the document registry and seeds the user's 49 items with stable IDs (safe to rerun). Categories, source, employee audience, optional/required flag, workflow and optional template link are stored separately from template binaries. No placeholder templates are created. Admin can add/edit/deactivate entries; registered users can read active entries. Apply locally with psql -h 127.0.0.1 -p 55439 -U docflow -d docflow -v ON_ERROR_STOP=1 -f database/025_document_catalog.sql. Local applied; other environments must apply before updating API.

## 026 Trainer assignments
เพิ่ม ForeignWorkerProfile.IsTrainer และ TrainerAssignment เก็บผู้สอน ผู้เรียน วันที่เริ่ม/สิ้นสุด และวันบันทึก/แก้ไข พร้อม foreign keys และป้องกันรายการซ้ำ
Local docflow (127.0.0.1:55439): รันและทดสอบแล้ว วันที่ 2026-12-05
ฐานอื่น: ยังไม่ได้รัน ต้องใช้ database/026_trainer_assignments.sql ก่อนเปิด API เวอร์ชันนี้ โดยตรวจฐานปลายทางก่อน
คำสั่ง: psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/026_trainer_assignments.sql
ทดสอบ Local: node tests/trainer.test.cjs (ข้อมูล MM-DEMO-001/002; คืนบทบาทและลบเฉพาะรายการที่ test สร้าง; audit ยังเก็บตามปกติ)

## 029 MEMO records (2026-12-09)
Adds MemoTopic and MemoRecord. Seeds 8 topics mapped to the ten F-HR-017 criteria supplied in the workbook. No employee rows from the workbook are imported. Records are HR/Admin/EmployeeManager only, have server-recorded author, audit history, retry deduplication and optimistic version checks. Positive/negative counts feed the employee report once per MEMO, regardless of how many criteria are linked. This does not implement training scores or trainer allowance calculations.
Local docflow (127.0.0.1:55439): migration applied and tests/memos.test.cjs passed. Other environments (including Dev170/Production): NOT applied; run database/029_memo_records.sql before API upgrade, including on a new database after the schema snapshot to seed topics.
Command: psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/029_memo_records.sql. Verify current_database() first and supply password using PGPASSWORD. This project uses SQL migrations manually (no automatic migrator).

## 030 Foreign worker multiple positions (2026-12-09)
Adds ForeignWorkerProfile.Positions (text array). Backfills existing position and Trainer role without deleting trainer assignments. The foreign-worker editor selects multiple positions and derives IsTrainer from the Trainer position; saves update employee display position and employment history atomically. Changes applied through employment records/documents also synchronize the profile positions. Local docflow (127.0.0.1:55439) applied; tests/foreign-positions.test.cjs passed, including multi-position round-trip, role toggling, preserving assignments, concurrency and employment-change sync.
Other environments (Dev170/Production) NOT applied: verify current_database(), then run psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/030_foreign_worker_positions.sql before starting the new API. Use PGPASSWORD for credentials.

### 031_training_assessments.sql
Trainer monthly assessments linked to assignments. Apply after 030 before starting updated API. Local: applied and verified; other databases must run this SQL using psql -v ON_ERROR_STOP=1 -f database/031_training_assessments.sql with the target connection settings.

### 032_assessment_criteria.sql
F-HR-017 criteria names/descriptions from 4451_001.pdf; updates MEMO mappings without changing record IDs/counts. Apply with target connection settings: psql -v ON_ERROR_STOP=1 -f database/032_assessment_criteria.sql. Local applied and verified; other environments pending. Training 1–5 scores remain unchanged; annual 10-point criteria are reference metadata, not automatic deductions or score conversion.


## 040 Trainer Thai / Myanmar (2026-12-11)
Adds NameMy and DescriptionMy to AssessmentCriterion and MemoTopic. Training topics receive initial Myanmar translations; Admin can edit both languages. Empty Myanmar translations fall back to Thai. Saved assessment snapshots include translations. Trainer access requires an active non-Thai Trainer profile and is limited to assigned trainees; grading and Admin configuration remain restricted. Language preference is stored per account in the browser.
Local: applied; Trainer authorization and bilingual topic round-trip integration tests passed. Dev170: NOT applied. Production: NOT applied.
Apply after 039, before deploying the API: `psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/040_trainer_bilingual.sql`. Verify the target database first; supply credentials through PGPASSWORD or a password prompt.

## 041 On-demand Trainer note translation (2026-12-11)
TrainingAssessment stores Notes (original), NotesThai, NotesTranslatedSource, NotesTranslatedAt and NotesTranslatedBy. Saving an assessment never calls Google. POST /api/training-assessments/{id}/translate requires the current version and authorized access; unchanged source returns the cached translation. Editing Notes retains the previous translation with its source snapshot, so clients mark it stale. Translation requests serialize with assessment saves to avoid mismatched source/translation; failures preserve both existing texts. Audit includes translation fields.
Configure Google Cloud Translation Basic (NMT) using server environment GoogleTranslation__ApiKey. For the local start script, an optional GoogleTranslationApiKey property in .local/development.json is also supported. Never commit credentials or expose them to the browser. Enable the Cloud Translation API and billing in the Google project. Only saved Trainer Notes are sent when the button is clicked; names and scores are not sent.
Local: migration applied; builds, original-only save, cached read, stale-source preservation, version conflict, missing-configuration and Trainer authorization tested. Live Google translation has NOT been tested because credentials are not configured. Dev170: pending. Production: pending.
Apply after 040 before starting the API: psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/041_trainer_notes_translation.sql

## 042 Probation assessment (2026-12-11)
Adds ProbationStatus lookup (0 unspecified, 1 pending probation, 2 passed), AppUser.ProbationStatusId/ProbationVersion and EmployeeAssessment.AssessmentType. Existing employees remain unspecified; no automatic classification from position text. Position remains the original job title; positionDisplay appends the pending label only for ID 1. Managers update status via the employee profile with optimistic version checks.
Separate probation list/detail routes use probation criteria from the database and existing MEMO/attendance/warning scoring rules. Calculate and save both require status ID 1; save serializes against status updates. History remains readable after passing and is immutable. Saving an assessment does not automatically change employee status. Annual and probation records may share the same date range.
Local: migration applied, frontend/backend builds passed, tests/probation-assessments.test.cjs passed (ID eligibility, text bypass rejection, status permissions/version, category separation, immutable history and passed-state validation). Dev170: NOT applied. Production: NOT applied.
Before API deployment run: psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/042_probation_assessments.sql. Verify target database and use PGPASSWORD or prompt; apply after 041.

## 043 - Database Thai/Myanmar translations

Apply `043_database_translations.sql` after 042 on existing databases. Local development (127.0.0.1:55439/docflow) applied and schema snapshot exported. Dev170 and Production have NOT been migrated. For each target use its approved connection: `psql "$env:TARGET_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/043_database_translations.sql`.

Adds TranslationEntry (UI/department/position text), AppUser.FullNameMy, and missing Myanmar annual-assessment topic translations. Seed inserts preserve administrator edits. Administrators manage translations at /app/translations; assessment topics retain their existing bilingual editor. Native employee names must be entered accurately in the employee form; they are not machine-translated. Missing translations fall back to original text. Seeded Myanmar wording should be reviewed by a fluent speaker.

Google on-demand note translation retains the original and caches Thai text with its source/version. Configure GoogleTranslation__ApiKey on the backend (or GoogleTranslationApiKey in the ignored local development configuration). No key is exposed to the browser. The official Basic v2 REST endpoint is used; a client library would still require Google credentials. Local credentials are currently absent: real Google translation has NOT been verified.

Validation: database-translations.test.cjs (DOCFLOW_TRANSLATION_TEST=1), trainer-access.test.cjs (DOCFLOW_TRAINER_TEST=1), and `dotnet run --project tests/GoogleNotesTranslator/GoogleNotesTranslator.csproj`. The Google test uses a fake HTTP handler, never the external service. Angular/API builds passed during implementation. Translation CRUD, optimistic concurrency, administrator permissions, Trainer ownership, cached translations and immutable submitted assessments were checked.

### Development keyless Google translation

Development now uses GTranslate 2.3.1 / GoogleTranslator2 (Google web RPC) when `GoogleTranslation:UseKeylessLibrary=true`, configured in appsettings.Development.json. No API Key is needed in this mode. Both Development environment AND the flag are required; Production retains the official keyed endpoint. This is an unofficial online Google connection, not an offline translator. No automatic retries or fallback to other services are performed.

Existing note fields and authorization remain unchanged. Translation happens only on request, persists Thai text alongside the original Myanmar text and source snapshot, and reuses a matching saved translation. Failure leaves the database unchanged. No new migration is needed beyond existing 043. Local enabled/tested; Dev170 and Production were not changed.

Verified live with synthetic Myanmar notes via the real application endpoint: original preserved, Thai persisted and read back, repeat request cached without version changes, Trainer permissions intact. Run `$env:DOCFLOW_TRAINER_TEST='1'; $env:DOCFLOW_LIVE_TRANSLATION_TEST='1'; node tests/trainer-access.test.cjs` against Local to repeat. This test deletes its temporary employee/assessment. Without the LIVE flag, permission/cache tests do not send text to Google. Google web requests may fail or be rate-limited; errors return a retry-later message without replacing existing translations.

### Current translation provider: Google Gemini API (supersedes Google Translate sections above)

The application now calls Gemini generateContent via backend-only HTTPS. GTranslate is removed from the API dependencies and there is no fallback to unofficial Google translation. This works in both Development and Production when configured.

Configure `GeminiTranslation__ApiKey` (or `GEMINI_API_KEY`) in the backend environment. For local development only, alternatively add `GeminiApiKey` to the existing ignored `.local/development.json`, preserving other fields, and restart the backend. Do not commit or send the key in chat. Optional `GeminiTranslation__Model` overrides the default `gemini-3.1-flash-lite`. Model availability must be checked against the configured Google project. Reference: https://aistudio.google.com/api-reference/generate-content .

Only the requested original note and translation instructions are sent, without employee IDs or other profile fields. Burmese source is treated as translation data; output is limited to Thai text. Only complete nonempty responses are saved; blocked, truncated, empty, timed out or failed responses leave existing data intact. Existing Thai translations remain cached by exact original text; switching provider does not automatically retranslate or erase them. Existing schema 043 remains sufficient; no new migration. Local code updated; Dev170 and Production not deployed.

Validation passed: backend/frontend builds; `dotnet run --project tests/GeminiNotesTranslator/GeminiNotesTranslator.csproj` (mock HTTP checks authentication, payload, filtered output and failures); Trainer permission/cache integration; translation database CRUD integration. No Gemini key is currently configured, so live Gemini translation has NOT been run. To run it after configuring a key, set DOCFLOW_TRAINER_TEST=1 and DOCFLOW_LIVE_TRANSLATION_TEST=1 then run tests/trainer-access.test.cjs; this sends only synthetic test notes and removes its temporary records.

## 044 - Independent supervisor grading and Myanmar-only training roster

Apply database/044_independent_supervisor_grades.sql after 043 before starting the updated API. Adds required TrainingAssessment.EmployeeId, backfills it from historical assignments, and makes AssignmentId optional for independent supervisor grades. Existing records, scores and history remain intact. The independent employee/month unique index prevents duplicate unassigned grades; API validation also checks existing graded rounds under an employee lock.

Local (127.0.0.1:55439/docflow): migration applied, schema exported, API/frontend builds passed, integration test passed for unassigned Myanmar candidates, independent grade save/read, duplicate rejection, Thai-target rejection and Trainer authorization. Dev170: pending after pull. Production: not deployed. Run against each approved target: `psql "$env:TARGET_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/044_independent_supervisor_grades.sql`.

The grade roster now comes from all employees whose ForeignWorkerProfile.WorkerType is myanmar, regardless of training assignments. The training roster only returns Myanmar learners and remains limited to the signed-in Trainer's own assignments (managers can select a Trainer). Grade rounds no longer require the employee to be in a training date range. No fake training assignments are created. Run tests/trainer-access.test.cjs with DOCFLOW_TRAINER_TEST=1 for regression coverage; all test records are removed.

## 046 - Initial probation criteria

See `046_probation_criteria.sql`. Populates probation criteria from annual topics only when the probation category is empty; existing admin configuration is preserved. Local applied and API saves verified. Dev170 and Production are not updated. The accompanying `scripts/refresh-realistic-development-data.cjs` is exclusively for disposable Local development data; do not run it during deployment. See `scripts/REALISTIC-DEVELOPMENT-DATA.md` for backup and verification details.

047_monthly_attendance_days.sql: run before deploying the monthly attendance import columns. Existing rows remain NULL until reimported. Apply on Local, Dev170 and Production separately.

048_memo_topic_kinds.sql: apply before deploying split MEMO topics. Retains legacy topic IDs, MEMO records and saved assessment snapshots; copies names and scores to independent positive/negative topics. Run with psql -v ON_ERROR_STOP=1 -f database/048_memo_topic_kinds.sql on each target database.

049_warning_options.sql: seed editable warning rules/document types from existing values. Run psql -v ON_ERROR_STOP=1 -f database/049_warning_options.sql before API deployment on each target database; existing WarningJson/PDF snapshots remain unchanged.

050_ceo_role.sql: เพิ่มบทบาท CEO ซึ่งมีสิทธิ์ Admin ร่วมด้วย รันด้วย psql -v ON_ERROR_STOP=1 -f database/050_ceo_role.sql ก่อนใช้สิทธิ์ใหม่บน Dev170/Production. ผู้ใช้ทั่วไปเข้าถึงเฉพาะข้อมูลส่วนตัวและ API personal-history ที่กรองด้วยบัญชีเข้าสู่ระบบ.

051_user_screen_access.sql: สิทธิ์รายหน้าจอเพิ่มเติมจากบทบาทเดิม (read/write) พร้อม Version และประวัติแก้ไข รัน psql -v ON_ERROR_STOP=1 -f database/051_user_screen_access.sql ก่อนเริ่ม API.
