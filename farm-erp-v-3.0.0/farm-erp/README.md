# Farm ERP — Angular 21 + Google Apps Script + Google Sheets

Multi-project farm ERP (poultry batches, crops/fields, dairy cattle, land leases, investors, ledger).
Frontend: Angular 21 (standalone, signals, zoneless, `@if/@for` control flow, no NgModules), Bootstrap 5 dark theme.
Backend: one Google Apps Script web app (`backend/Code.gs`) using Google Sheets as the database and Google Drive for receipt images.

```
backend/Code.gs            Apps Script API (paste into the script editor)
backend/appsscript.json    Manifest (scopes + web-app access)
src/environments/environment.ts   <- put your Web App URL here
src/app/core/              models, api/auth/erp services, guards, image util
src/app/shared/            modal, confirm modal, reference-blocked modal
src/app/features/          login, dashboard (shell + overview), transactions, batches,
                           dairy, land, investors, users, changelog
```

## 1. Backend setup (≈5 min)

1. Create a new Google Sheet (any name). Open **Extensions → Apps Script**.
2. Replace the contents of `Code.gs` with `backend/Code.gs`.
   (Optional: Project Settings → *Show "appsscript.json"* → paste `backend/appsscript.json`, and set your `timeZone`.)
3. Select the function **`setupDatabase`** and click **Run**. Approve the Sheets + Drive permissions.
   This creates all 9 tabs with headers, seeds categories and a changelog entry, and creates the first admin:
   **username `admin` / password `admin123`** — change it right after first login (Users → edit).
4. *(Optional)* run `installDailyAlertTrigger` once so lease alerts are also generated daily at 06:00 without anyone logging in.
5. **Deploy → New deployment → type: Web app** → *Execute as:* **Me**, *Who has access:* **Anyone** → Deploy.
   Copy the Web App URL (ends in `/exec`).
6. After editing `Code.gs` later: **Deploy → Manage deployments → Edit → New version** (the URL stays the same).

> Receipt images are saved to a Drive folder named `Farm_ERP_Receipts_Images` (created automatically, link-sharing = view).
> The sheet's script timezone drives date handling; set it in `appsscript.json` / Project Settings.

## 2. Frontend setup

Requires Node 22+/24, npm 10+/11, Angular CLI 21.

```bash
npm install --legacy-peer-deps      # (plain `npm install` also works on most setups)
# edit src/environments/environment.ts -> apiUrl: 'https://script.google.com/macros/s/XXXX/exec'
npm start                            # http://localhost:4200
npm run build                        # production build -> dist/farm-erp/browser
```

Deploy `dist/farm-erp/browser` to any static host (Firebase Hosting, Netlify, GitHub Pages, Nginx…).
For SPA routing configure a fallback to `index.html`.

## 3. How it fits together

* **API**: `POST {action, auth:{username,token}, data}` sent as `text/plain` (no CORS pre-flight). Responses are
  `{status:"success"|"error", code?, message?, references?, ...}`.
* **Auth**: browser hashes the password with SHA-256 (Web Crypto) → `login` compares with `Users.Password_Hash`, issues a UUID
  stored in `CacheService` for 6 h. Every other action re-validates `username + token` and re-reads the user row
  (so deactivating a user takes effect immediately). 5 failed logins lock that username for 5 minutes.
* **Roles**
  | Role | Can do |
  |---|---|
  | Admin | everything, user management, changelog, sees activity log |
  | ManagingPartner | CRUD on batches, cattle, land, investors, transactions (within `Allowed_Projects`); lease renewal; alerts |
  | Staff | add/edit transactions for allowed projects, delete only their own |
  | Investor | read-only, limited to allowed projects and their own investor record |
  | any user with `Can_Add_Users` | may add non-Admin users |
* **Referential integrity**: deleting a batch/cattle/land/investor/user first scans the referencing sheets; if anything points to it the API
  returns `code: "IN_USE"` + `references[]` and the UI shows the *Cannot delete* popup listing the blockers.
  (A cattle/land record that auto-created its purchase transaction is therefore blocked until that transaction is deleted.)
  Investor name is the foreign key, so it can't be renamed.
* **Automation**: adding cattle (`Purchase_Price > 0`) or land (`Capital_Or_Rent_Amount > 0`) writes a ledger transaction;
  `renewLandLease` advances `Next_Payment_Date` (+4 months Seasonal / +1 year Yearly) and logs a *Land Rent* expense;
  `checkAndGenerateLeaseAlerts()` runs on Admin dashboard load (and optionally on a daily trigger) and writes at most one `PAYMENT_DUE` log per land record per day.
* **Live formulas** are written by the script for each new row: project income/expense/net (`SUMIFS` over `Transactions`),
  land `Payment_Alert_Status`, `Transactions.Month_Year`, and investor invested / profit share / withdrawn / net payable.
  Don't type over those columns. Investor "Withdrawn" = transactions with category `Investor Withdrawal` (the *Record withdrawal* button creates them).
* **UI guardrails**: modals are re-parented to `<body>`, `position: fixed`, `z-index: 3000`; no hover rule in the app uses `transform`.
  All foreign keys (project/asset, investor, category) are `<select>`s fed from the store.

## 4. Notes / limits

* Apps Script web apps are not instant (≈0.5–2 s per call) and Sheets is not a high-concurrency database; the script serialises writes with a lock.
* The password hash travels as SHA-256 only; use HTTPS hosting. For a stronger setup add a per-user salt on both sides.
* Receipt images are compressed in the browser (max 1400 px JPEG) before upload.
