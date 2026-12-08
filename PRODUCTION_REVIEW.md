# Washnah Portal production review

**7 December 2026.** Five application blockers from the earlier review have been addressed in the working source. The Git release and Odoo 17 integration were excluded at the owner's request. Live deployment still requires hosting configuration and client acceptance.

| Earlier finding | Change | Verification |
| --- | --- | --- |
| Read access survived department changes and disablement | The request proxy, identity endpoint, and dashboard authorization use the active database user. The session cookie identifies the user. Database authorization failures deny access. | An existing Finance session picked up a transfer to Procurement. Its Finance reads were denied, its Procurement reads succeeded, and its page redirect changed. Disablement and deletion invalidated subsequent identity and data requests. Viewer writes and cross-department reads were denied. |
| Production could use a public signing secret or demo accounts | Production startup requires a private signing secret and database configuration. The former example key is rejected. The example file contains no signing secret. The local example-derived key was rotated. Demo seed accounts are denied production login, and the seed command requires development mode. A separate command provisions a named administrator. | Production startup failed with an empty or short secret. A generated administrator signed in and administered the test users. Real administrator provisioning for the client requires the client's identity and hosting environment. |
| Concurrent Procurement editors could lose work | Reads return a consistent database snapshot with its revision. A save checks and advances that revision atomically. The browser serializes its own saves, reapplies disjoint record changes, and reports conflicting edits to the same record. The interface acknowledges successful saves after the server confirms them. | Simultaneous HTTP writes from the same revision yielded one success and one conflict. Both independent records survived the retry. A conflicting edit to the same record was rejected. Two independent Chrome editor sessions successfully added different projects. |
| Empty or unavailable databases could display or receive samples and browser business records | Finance and Procurement load shared business data from the server. Empty databases stay empty and failed reads display an unavailable state. Production Finance omits the sample-load action. Supported imports require an explicit editor action. | Seed operations were rejected, opening Finance with old browser data left the database empty, and the Procurement view ignored its old browser data. Simulated read outages in Chrome showed an error in both dashboards. |
| High-severity runtime dependency findings | The application uses Prisma 7.10.1, its PostgreSQL driver adapter and a patched Effect 3.22.6 for Prisma configuration. | The npm registry audit of the production dependency tree reported **zero vulnerabilities**. |

## Deployment and recovery checks

- The production build generates Prisma Client automatically. Runtime and migration tooling both honor the configured PostgreSQL schema.
- A versioned baseline migration initialized an empty test schema. A separate rehearsal baselined an existing schema created with `db push` and retained a pre-existing project.
- The public health endpoint returned HTTP 503 with a generic response for a database missing the application tables, and HTTP 200 after migration.
- PostgreSQL `pg_dump` and `pg_restore` recovered a disposable schema with its Finance and Procurement records and valid migration history.
- Sixteen concurrent authenticated reads succeeded locally. Actual hosting latency, capacity and availability depend on the deployment environment.
- The regression suite exercises all eight API routes. It runs only against a randomly named schema on a local database and removes that schema afterward. Build, test, administrator provisioning, baseline adoption and rollback instructions are in the [README](README.md).

## Before client cutover

Set the production host's own secret and database connection, provision the client administrator, and apply the appropriate schema procedure. Verify HTTPS login and logout, monitoring, backups, and expected workload on the actual host. Reconcile the client's approved data import before opening staff access. The verification above used generated accounts and isolated local PostgreSQL data.
