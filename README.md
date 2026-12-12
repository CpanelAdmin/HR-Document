# Docflow — Angular + ASP.NET Core + PostgreSQL

Local development application. The frontend is Angular 21 (standalone components, reactive forms and routing), the API is ASP.NET Core 10 with Identity, and records are stored in PostgreSQL. No Portal login is used.

## Run

From the repository directory, run:

```powershell
npm ci
./scripts/start-database.ps1
./scripts/start-api.ps1
```

Keep the API terminal open. In another terminal run `npm start`.

- Register: http://127.0.0.1:4200/register
- Login: http://127.0.0.1:4200/login
- API: http://127.0.0.1:5087
- Project PostgreSQL: 127.0.0.1:55439 (separate from existing PostgreSQL services/databases).

The database script expects PostgreSQL 18 at `C:\Program Files\PostgreSQL\18\bin`; pass `-PostgresBin` to change it. It creates a project-local database cluster in `.local/postgres` and generates random development credentials in `.local/development.json` (gitignored). The administrator credentials are `AdminEmail` and `AdminPassword` in that file. Registration always creates an Employee, never an Admin. Do not publish this local file.

## Implemented in Angular

- Two-step registration: account details, then employee profile. Optional information may remain blank.
- Login/logout with server-issued HttpOnly SameSite cookie, password hashing through ASP.NET Identity, login lockout and request rate limiting.
- Route authentication and server-side authorization for template uploads/downloads.
- Employee directory and full-page profile editing. As requested, authenticated users can view/edit employee records; this is an internal-workspace policy, not public self-service isolation.
- Employee selection, document checkbox list, registered data → Word/PDF fields, preview, download and print controls. Missing mapped values are blank.
- Admin upload of DOCX tags or fillable PDF forms, field mapping, department/category selection and Employee access checkbox. Files are stored in PostgreSQL.
- Responsive Login/Register and workspace layouts.

The existing HTML prototype is preserved (`npm run start:legacy`, port 8765). Its advanced custom Role management, department/category CRUD, PDF coordinate overlays, print history and signed-scan archive have **not yet been migrated** to the Angular/API implementation. Browser-local prototype records/files are not silently copied into the new database. The new application currently has Admin and Employee roles. Do not treat this as full feature parity with the earlier prototype.

## Checks

```powershell
npm run build
dotnet build api/Docflow.Api.csproj
node tests/auth-api.test.cjs
```

The API integration test requires the project API/database to be running. It creates a clearly named test employee and two sample templates in this development database; it does not use production data. It checks duplicate and empty-password rejection, short passwords without character-composition requirements, login failure, cookies, anonymous/admin restrictions, employee persistence, CSRF-header enforcement and authorized file download. Browser QA covered registration → login → filled Word/PDF preview, blank optional fields, logout, and mobile registration layout.

## Before production

This is a working local development build, not a deployed service. Configure an organization-controlled database and HTTPS, keep frontend/API same-origin, replace `EnsureCreatedAsync` with reviewed EF migrations before evolving an existing schema, manage Data Protection keys and secrets outside source, and define the internal registration/approval policy. Email verification, password recovery, account administration and general security audit logging are not implemented yet. Employment-change history is implemented. Login/Register intentionally do not display nonfunctional reset-password links.

Dependency audit currently reports development-tool transitive advisories in Angular CLI's package tooling (including `tar`, `glob` and `minimatch`). A nonbreaking `npm audit fix` did not resolve them; audit and upgrade the CLI toolchain before production CI rollout. No force upgrade was applied to the existing project.

## Angular source structure

- `frontend/src/app/features/auth/`: separate Login and Register components.
- `frontend/src/app/features/employees/`: employee list and employee detail components.
- `frontend/src/app/features/documents/`: document creation component.
- `frontend/src/app/features/templates/`: admin template-management component.
- `frontend/src/app/layouts/`: auth layout, app shell, sidebar and header.
- `frontend/src/app/shared/employee-fields/`: shared reactive-form fields used in Register and employee details.
- `frontend/src/app/core/`: API service, route guards and data models.
- `frontend/src/app/app.routes.ts`: lazy-loaded page routes.

Each page has its own TypeScript and HTML files. Global design tokens and responsive styles remain in `frontend/src/styles.css`.

## Run backend in Visual Studio

Open `Docflow.sln`, set `Docflow.Api` as the startup project, select the `Docflow API` launch profile, and press F5 (debug) or Ctrl+F5 (without debugging). Use a Visual Studio installation supporting the .NET 10 SDK with the ASP.NET and web development workload.

First run `./scripts/start-database.ps1` from the repository root. In Development, the API reads the same gitignored `.local/development.json` as the CLI; no database password is placed in launchSettings.json. Explicit connection configuration takes precedence. The API listens on `http://127.0.0.1:5087`, matching the Angular proxy. Do not run `start-api.ps1` simultaneously with the Visual Studio backend on this port. The startup browser opens `/api/health`.

## Employment changes and history

Open an employee profile and select the department / position / salary change link. The full-page form records new values, effective date and reason. Saving updates the current profile and adds an immutable before/after history entry with employee code, recorder and timestamp. The profile filters history by department, position or salary. Ordinary profile editing cannot bypass history for department or position changes.

Existing databases must apply `database/003_employment_history.sql` before running the updated API. Effective dates support today and chronological past entries; future scheduled changes are not supported. Access follows the existing authenticated internal employee-directory policy.

Validation: `npm run build`, `dotnet build Docflow.sln --no-restore`, and `node tests/employment-history.test.cjs`. The integration test uses a clearly named dummy employee and checks history persistence, concurrent updates, invalid input and attempts to bypass history. Browser verification covers salary save, before/after display and department-history filtering.


## Record dates and edit history

Employee profiles show creation and last-update times and a separate field-level activity history with recorder and old/new values. Display uses Thailand time (UTC+7), storage uses UTC. Existing records with unknown creation dates are labelled unknown. Employment effective dates remain separate from actual recording times. Apply database/004_record_dates_and_audit.sql to an existing database. Validation: node tests/record-audit.test.cjs.


Employee access policy: Admin, HR and EmployeeManager roles can list/manage employees and employment changes. All signed-in users can read/edit their own basic profile and view their own activity; document creation for ordinary users uses only their profile. Other employees cannot be read or updated through direct API requests. Registration always grants Employee, never an HR role. No existing account is automatically promoted. This replaces the earlier internal-directory policy.


## Applicant and government document requests

Select upload-only catalog documents on Create Documents and choose Create Requests. Pending requests appear in Document Return Tracking; attach PDFs there to archive immediately. Existing pending requests for the same employee/catalog entry are reused. Documents not listed in the catalog can still be added by name in the employee archive. Upload-only requests have no generated original and no initial print count; archived attachments support preview/reprint.

Apply `database/027_document_requests.sql` to existing databases before deploying this API. Applied to the local development database; other environments must apply it separately. Schema snapshot: `database/001_schema.sql`. Validation: Angular production build, API build, and `node tests/document-requests.test.cjs` (creates labelled development examples for DEMO-HR-001).

## Warning forms adapted from QualityApp Memo

The Create Documents page's แบบฟอร์มใบเตือน entry now uses the negative Memo form and F-HR-011 layout from `C:/Users/ITCpanel/QaulityApp/Qaulity Fontend/src/app/features/memo/pages/`. The logo and rule list are copied, while employee/signatory choices come from Docflow. QualityApp files and data are unchanged; historical QualityApp memos are not imported. Date, rule, reason, penalty, four signatories and occurrence are saved as WarningJson with the issued PDF when printing. Reprints use the original PDF and existing document ID. One-year history uses non-cancelled warnings issued in Docflow. Selecting a document type never applies an employment termination automatically.

Existing databases: apply `database/028_warning_snapshot.sql` before starting the updated backend. Local docflow (127.0.0.1:55439) applied and tested; other environments still need this migration. Run `node scripts/setup-warning-template.cjs` against local development to register the template and link catalog item 30; the script is idempotent. Runtime renderer: `vendor/warning-template.js`, form: `frontend/src/app/features/documents/warning-form.component.ts`. PDF uses the existing Sarabun font with Thai shaping and Letter page size, logo, prose, history table, signature blocks and page numbers. Lengthy content flows onto continuation pages.

Validation: Angular/API build, browser form and Preview, rendered single-page and four-page PDFs, and `node tests/warning-document.test.cjs`. Test creates a clearly labelled warning for DEMO-HR-001 and checks original-file retrieval, snapshot persistence and duplicate-safe reprinting. Preview fixtures are under `samples/warning/`.

### Migration 045: training score snapshot
Run after 044, before starting the updated API:

```powershell
psql "$env:TARGET_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/045_training_score_snapshot.sql
```
Old Trainer results remain unchanged. New results store monthly MEMO, warnings, leave, lateness and scoring-rule snapshots. Scores use a 100-point base; supervisor grading remains independent. Missing attendance data is shown as pending, not confirmed zero.
