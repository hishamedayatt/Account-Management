# Washnah Portal

A Next.js App Router project using React, Tailwind CSS, and JavaScript. The three original HTML exports are in the parent folder.

## Run locally

Install Node.js 20.9 or later. From this directory in Windows PowerShell:

```powershell
npm.cmd ci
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

Standalone mode uses the original sample records on first launch and saves edits in the current browser and origin. Existing records held by the hosted artifact service require a separate export and import. In procurement, follow-ups and weekly reports can be opened as email drafts or downloaded. Accounts PDF exports use the browser’s print-to-PDF flow.

The hosted hub’s permissions view and accounts connectors rely on a host that supplies the original Claude artifact capabilities. The standalone app has no server-side authentication, shared database, or email sender. Use a private local environment until those services are configured for company use.
"# Account-Management" 
