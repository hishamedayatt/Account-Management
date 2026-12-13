# SQL Injection Audit Report

**Assessment date** 10 December 2026 (Asia/Riyadh)  
**Scope** `washnah-portal`, `washnah-backend`, and the PostgreSQL permissions and routines visible to both saved database connections.

The review found no confirmed request-to-SQL injection path in the application source. It found one group of HTTP error responses that could expose database internals, overprivileged database credentials, and one missing backend route-parameter validation check. The code fixes and isolated PostgreSQL tests passed. Database role separation is ready to adopt. The live deployment’s active role and grant configuration remain unverified.

## Findings

### SQLI-01 — Database error disclosure

- **Severity and affected modules** Medium. Admin user management and authentication.
- **Locations** `washnah-backend/src/app/api/users/route.js:34` and `:69`, `washnah-backend/src/app/api/users/[id]/route.js:45` and `:61`, and `washnah-backend/src/app/api/auth/login/route.js:48`. Line numbers refer to the remediated files.
- **Vulnerable code** User-management handlers returned `error?.message || 'Failed to create user'` and equivalent fallbacks for list, update, and delete. The unexpected login handler returned `error?.message || 'Unexpected server error'`.
- **Evidence** A Prisma exception reaching those fallbacks supplied its own message to the client. PostgreSQL constraint failures were induced on dummy users in the isolated test schema. Create, update, and delete now return exact, fixed HTTP 500 responses. The test also checked that the blocked create and update wrote no data and that the referenced user survived the blocked delete.
- **Secure replacement** Return fixed, operation-specific messages for unexpected failures. Preserve expected responses for invalid credentials, database unavailability, duplicate email, and a missing user.
- **Status** Remediated and built. The forced database error test covered create, update, and delete. The list and unexpected login fallbacks were reviewed by source.

### SQLI-02 — Excessive database privileges

- **Severity and affected modules** High potential impact. Shared PostgreSQL credentials affect all database-backed modules.
- **Locations** `washnah-backend/src/lib/db/createClient.cjs:5`, `washnah-backend/prisma.config.ts:9`, `washnah-backend/prisma/runtime-grants.sql:4`, and `washnah-backend/README.md:40`.
- **Configuration before remediation** The application and Prisma migration CLI both read `DATABASE_URL`. The saved credentials gave the application effective database and table ownership if used for runtime access.
- **Evidence** Read-only PostgreSQL catalog checks showed the saved local role was a superuser with `CREATEROLE`, `CREATEDB`, and `BYPASSRLS`. The saved Render role had `CREATEROLE` and `CREATEDB`. Both had effective ownership of the connected database and all six application tables, `CREATE` on the database and `public` schema, and `TRUNCATE` on all six application tables.
- **Secure replacement** The server reads `DATABASE_URL`. Set it to a restricted login and provide the schema owner's `MIGRATION_DATABASE_URL` to Prisma migration jobs. The checked-in grants give the runtime role schema `USAGE` and table-level `SELECT`, `INSERT`, `UPDATE`, and `DELETE` for the six application tables. The backend README documents role creation, grant verification, and deployment configuration. Prisma CLI retains a fallback to `DATABASE_URL` for existing installations.
- **Test result** In a disposable PostgreSQL 17 instance, the restricted role supported health, login, user listing, and Finance and Procurement saves through the built backend. The role lacked schema `CREATE`, table ownership, `TRUNCATE`, and access to Prisma migration history. Separate migration credentials applied the migrations.
- **Status** Code, grants, and local verification complete. Credential rollout is pending. The catalog checks used the saved Render connection. Render service configuration and grants were left untouched.

### SQLI-03 — Missing backend user ID validation

- **Severity and affected modules** Low. Admin user update and deletion.
- **Locations** `washnah-backend/src/app/api/users/[id]/route.js:24` and `:52`, `washnah-backend/src/lib/requestValidation.js:8`, and `washnah-portal/src/app/api/[...path]/route.js:7`.
- **Vulnerable code** The backend previously read `const { id } = await params` and forwarded it to Prisma as `where: { id }` without checking the ID format. The frontend proxy already checked URL segments. Prisma used the ID as an exact lookup value, so the review found no SQL injection at this sink.
- **Secure replacement** After the role check, validate the ID in the backend with Zod and pass `id.data` to the same Prisma lookup. Malformed IDs receive HTTP 400 and missing valid-format IDs receive HTTP 404.
- **Test result** Both PATCH and DELETE rejected malformed IDs through the proxy and directly against the backend. Viewer requests received HTTP 403. The dummy user remained intact after the rejected operations.
- **Status** Remediated and tested.

### SQLI-04 — Unsafe raw SQL API in the test fixture

- **Severity and affected modules** Informational. Local production integration harness.
- **Location** Formerly `washnah-portal/tests/production.cjs:53` and `:55`. Replacement at `washnah-portal/tests/production.cjs:12`.
- **Prior code and evidence** The harness used `$executeRawUnsafe` with string-built `CREATE SCHEMA` and `DROP SCHEMA` statements. The schema names came from locally generated random hexadecimal bytes. The review found no application request path into this code.
- **Secure replacement** Assert the exact generated test schema format, bind the name to a transaction-local setting, and use fixed tagged SQL with PostgreSQL `format('%I', ...)` for the identifier. Restrict the harness to a loopback database and explicitly point the migration command at the new scratch schema.
- **Test result and status** The suite created, migrated, tested, and cleaned up its own scratch schema in the disposable instance. Remediated and tested.

## Request-to-database trace

The frontend forwards API paths, query strings, and request data through `washnah-portal/src/app/api/[...path]/route.js:5`. The backend enforces its own authentication and authorization. The audit inventoried 14 HTTP method and route combinations in 10 backend route files. No Next.js Server Actions were found.

| Entry point | Validation and database execution | Isolated regression evidence |
| --- | --- | --- |
| `POST /api/auth/login` | `loginBody` checks the payload in `washnah-backend/src/lib/requestValidation.js:35`. The normalized login identifier enters Prisma `user.findUnique({ where: { email } })` at `washnah-backend/src/lib/auth/localAuth.js:22`. Password verification uses bcrypt. | Malformed identifier returned 400, unknown identifier returned 401, neither issued a session cookie, and dummy users could sign in. |
| `GET /api/auth/me`, `POST /api/auth/logout` | The user lookup uses a verified session's `uid` in an exact Prisma filter at `washnah-backend/src/lib/auth/currentSession.js:10`. Logout expires the cookie. | Invalid session returned 401. Logout returned a cookie with `Max-Age=0`. |
| `GET /api/health` | Fixed Prisma `findFirst` probes at `washnah-backend/src/app/api/health/route.js:10`. Query parameters are unused. | An arbitrary label had no effect. The unmigrated scratch schema returned the fixed 503 health response. |
| `GET`, `POST /api/accounts` | Role-gated read at `washnah-backend/src/app/api/accounts/route.js:17`. An action schema, collection allowlist, validated document ID, and JSON data shape feed Prisma `upsert` or targeted `deleteMany` at `:51`–`:60`. | Invalid collection, ID, and payload types returned 400. Disallowed roles could neither write nor delete. Quoted identifiers and ordinary punctuation survived a successful save; the document remained after a denied delete. |
| `GET`, `PUT /api/procurement` | Snapshot reads use fixed model ordering at `washnah-backend/src/app/api/procurement/route.js:12`. The write checks the caller, validates the snapshot, and gates the transaction on its revision before the ORM writes at `:89`–`:116`. | Viewer write returned 403. Malformed changes returned 400 and left the snapshot unchanged. Valid punctuation round-tripped. Existing concurrent-save and revision tests passed. |
| `POST /api/admin/finance-import`, `POST /api/admin/procurement-import` | Admin role, bounded upload, and structured parsing precede the ORM writes at `washnah-backend/src/app/api/admin/finance-import/route.js:34` and `washnah-backend/src/app/api/admin/procurement-import/route.js:38`–`:96`. | Both routes returned 401 without a session, 403 for Procurement staff, and 400 for malformed IDs. Valid dummy records arrived in their intended Finance and Procurement responses. |
| `GET`, `POST /api/users`; `PATCH`, `DELETE /api/users/[id]` | Role gate, fixed sort and selected fields, Zod body and ID checks, and exact ORM operations at `washnah-backend/src/app/api/users/route.js:21` and `:38`, and `washnah-backend/src/app/api/users/[id]/route.js:21` and `:49`. | Role checks, invalid types, missing records, duplicate email, literal text, password hash omission, and database error redaction passed. |

### Search, files, reports, and database functions

- Procurement search and filters run on already-loaded records in `washnah-portal/src/features/procurement/components/Orders.jsx:103`. Finance reports calculate and render from client-side data at `washnah-portal/src/features/accounts/reports/reports.js:2682`. Backend reads with ordering use constant Prisma fields. Client query string values did not determine a SQL filter, sort column, or query structure on the inspected routes.
- Finance parses Excel spreadsheet records with SheetJS at `washnah-portal/src/features/accounts/model.js:558` and writes data through the same Finance API client at `washnah-portal/src/features/accounts/data/accountsDatabase.js:16`. Procurement CSV parsing at `washnah-portal/src/features/procurement/orderCsv.js:202` feeds the snapshot API through `washnah-portal/src/features/procurement/useProcurementData.js:73`. JSON exports imported through the Admin endpoints receive server-side validation before database writes.
- Application source contained zero `$queryRawUnsafe`, `$executeRawUnsafe`, `Prisma.raw`, or request-built SQL statements. Committed production migration SQL was static DDL. No custom stored procedures or user-defined functions were found in the migrations or in the `public` schema catalog of either inspected connection. The remaining raw calls are tagged SQL in the test harness. The variable test inputs are bound values. The scratch schema name is quoted as an identifier with `%I`.
- The review used the Prisma and OWASP guidance on keeping data separate from SQL structure and restricting runtime privileges. [Prisma raw queries](https://www.prisma.io/docs/orm/v7/prisma-client/using-raw-sql/raw-queries) · [OWASP SQL Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)

## Verification results

| Check | Result |
| --- | --- |
| Frontend production `npm.cmd run build` | Passed |
| Backend production `npm.cmd run build`, including Prisma generation | Passed |
| Existing formatter unit test | Passed |
| Existing production integration suite covering role access, initialization, persistence, and concurrent saves | Passed |
| Five SQL injection regression subtests at `washnah-portal/tests/sql-injection-regressions.cjs:16` | Passed |
| Independent restricted-role PostgreSQL and backend smoke check | Passed |

Node reported **7 passed, 0 failed, 0 skipped**, counting the five subtests and their integration parent. The production-mode HTTP tests exercised the built frontend proxy and backend against a new loopback PostgreSQL 17 instance populated with dummy records. Fixed database constraints were used to check the response to real PostgreSQL errors. Production checks were limited to read-only catalog queries. No existing databases were reset or deleted, and no existing records were written by the audit.

Repeat the automated checks with both projects built and the frontend terminal's `DATABASE_URL` set to a disposable loopback PostgreSQL instance. The database role used by the harness must be able to create its scratch schema. Run the following from `washnah-portal`.

```powershell
node --test --test-timeout=45000 tests/i18n-formatters.test.mjs tests/production.cjs
```

## Untested areas

- Render and Vercel release parity, the active Render service's effective role, and hosted behavior after rotating the runtime credential. No production HTTP write or fault tests were run.
- Forced failures on the user-list read and the unexpected login fallback. The fixed error branches were inspected. The regression suite induced PostgreSQL failures on user creation, update, and deletion.
- Excel and CSV import UI replay and PDF/report browser rendering. Their source and API persistence boundaries were traced. JSON import endpoints were exercised directly through the frontend proxy.
- External Odoo operations, database objects in other schemas or databases, third-party dependency internals, and unrelated vulnerability classes.
