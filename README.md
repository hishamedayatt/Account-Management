# Washnah Portal

A Next.js App Router project using React, Tailwind CSS, and JavaScript. The three original HTML exports are in the parent folder.

## Run locally

Use Node.js 22.12 or newer on the 22.x line, or Node.js 24 or later. Configure DATABASE_URL and SESSION_SECRET in a private .env file. From this directory in Windows PowerShell:

```powershell
npm.cmd ci
npm.cmd run db:generate
# For a new, empty database
npm.cmd run db:deploy
npm.cmd run dev
```

Open `http://localhost:3000`. On macOS and Linux, use `npm` in place of `npm.cmd`.

```powershell
npm.cmd run build
npm.cmd start
```

| Route | Source HTML | Features |
| --- | --- | --- |
| `/` | بوابة وشنه.html | Arabic navigation, account and procurement entry points |
| `/accounts` | لوحة النقد والالتزامات.html | Cash and bank accounts, liabilities, guarantees, tenders, facilities, invoices, projects, financial reports, and workbook tools |
| `/procurement` | Procurement Tracking Portal.html | Project and purchase orders, six-installment schedules, claims, shipment tracking, CSV exchange, supplier follow-ups, and weekly reports |

## Source layout

```text
src/
  app/             Next.js pages, metadata, and route styles
  features/
    hub/           Hub and permissions presentation
    accounts/      Dashboard, section components, reports, and data access
    procurement/   Portal components, purchase-order rules, and CSV handling
  lib/             Browser storage and download utilities
public/
  brand/           Images extracted from the original files
```

## Data and integrations

Finance and Procurement read their shared business records from PostgreSQL. With a new database the dashboards open empty. A department editor can import supported files or enter records. The portal returns an unavailable state if the database cannot be read.

To import a Finance JSON export from the Claude artifact, sign in as Super Admin and open **User Management → Import Finance JSON**. Choose the file (up to 10 MiB), review the collection counts and export warnings, then select **Confirm import**. The import preserves original IDs and adds only records whose IDs are new within their collection. You can safely upload the same file again.

### Production setup

1. Set `DATABASE_URL` and a private random `SESSION_SECRET` in the host's environment. Generate the secret in your secret manager, or generate 32 random bytes with Node and store the result there. Each environment needs its own secret. Restarting with a new value signs out existing sessions.
2. Run `npm ci` and `npm run build`. The build generates Prisma Client. The build or migration runner needs the matching Prisma engines or access to Prisma's binary distribution.
3. For a fresh database run `npm run db:deploy`. For an existing database previously created by `db push`, take a restorable backup first. Use `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code`. Only when it exits 0 and the matching tables already exist, record the baseline with `npx prisma migrate resolve --applied 0001_baseline` and then run `npm run db:deploy`. Investigate differences before baselining. These commands target the database named in the environment.
4. To provision a real administrator, temporarily supply `ADMIN_EMAIL`, `ADMIN_NAME` and `ADMIN_PASSWORD` through the environment and run `npm run db:admin`. This creates a new account and preserves existing accounts. Remove the bootstrap password from the environment afterward. A current administrator can provision department staff and Viewers in User Management. The demo seed is restricted to development.
5. Start with `npm start` behind HTTPS. Monitor `GET /api/health` for HTTP 200. Verify login and logout at the final domain.

### Restore and release verification

Take a PostgreSQL custom-format backup with `pg_dump --format=custom --file=portal.dump` using the standard PostgreSQL connection environment for the intended database. Protect the backup as client data. Rehearse restoration to a separate empty database with `pg_restore --exit-on-error --no-owner --no-acl --dbname=<recovery_database> portal.dump`. Check record counts, relationships and `prisma migrate status` against the recovery database. Before rollback, stop writes and preserve a fresh backup. Restore the pre-release backup into a separate database, validate it, and point the matching application version at that database. Reconcile any writes made since the backup before reopening access.

After a production build, run `node --env-file=.env --test tests/production.cjs` against a local **test** PostgreSQL database. It uses an isolated schema and generated users. See [the production review](PRODUCTION_REVIEW.md) for the recorded checks and deployment scope.
