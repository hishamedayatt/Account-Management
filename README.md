# Washnah Portal

The Next.js frontend uses React and Tailwind CSS. The sibling `../washnah-backend` project contains the API routes, authentication, and PostgreSQL access. The three original HTML exports are in the parent folder.

## Run locally

Use Node.js 22.12 or newer on the 22.x line, or Node.js 24 or later. In one Windows PowerShell terminal, open `washnah-backend`. Its private `.env` holds `DATABASE_URL` and `SESSION_SECRET`.

```powershell
cd ..\washnah-backend
npm.cmd ci
npm.cmd run db:generate
# For a new, empty database
npm.cmd run db:deploy
npm.cmd run dev
```

In a second terminal, open `washnah-portal` and start the frontend.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open `http://localhost:3000`. The development frontend forwards API calls to `http://127.0.0.1:3001` by default. Set `BACKEND_URL` in `.env.local` to use a different backend or run the production frontend locally. On macOS and Linux, use `npm` in place of `npm.cmd`.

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

Deploy `washnah-backend` first as a Render Web Service with PostgreSQL. See the README in that folder for the backend commands and database setup.

Import `washnah-portal` into Vercel with the Next.js preset and Node.js 24. Keep the default root, build, and output settings. Set `BACKEND_URL` to the backend's public HTTPS origin, for example `https://washnah-backend.onrender.com`. Deploy and check `/api/health` on the Vercel URL before testing login and logout.

### Restore and release verification

Take a PostgreSQL custom-format backup with `pg_dump --format=custom --file=portal.dump` using the standard PostgreSQL connection environment for the intended database. Protect the backup as client data. Rehearse restoration to a separate empty database with `pg_restore --exit-on-error --no-owner --no-acl --dbname=<recovery_database> portal.dump`. Check record counts, relationships and `prisma migrate status` against the recovery database. Before rollback, stop writes and preserve a fresh backup. Restore the pre-release backup into a separate database, validate it, and point the matching application version at that database. Reconcile any writes made since the backup before reopening access.

After building both projects, run `node --env-file=../washnah-backend/.env --test tests/production.cjs` from the frontend. The test starts both services and uses an isolated schema and generated users. If the backend is checked out somewhere else, set `PORTAL_BACKEND_DIR` and adjust the env-file path.



postgresql://washnah_admin:Yp4Ww6CAd75L7lfpF80zy8pLr438j3m0@dpg-dcbu7fflk1mc73fnelkg-a.oregon-postgres.render.com/washnah