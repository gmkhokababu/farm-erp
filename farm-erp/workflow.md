# Farm ERP — Project Workflow Index

> ei file ta holo amader project er index. kon file e ki kaj hoyeche ar porer step e ki hobe ta ekhane track rakha hobe.

## Step Index

- [x] **Step 1: Project & Node Setup** -> Node.js v24 LTS, Angular CLI v21.2.32, `farm-erp` project created (`ng new farm-erp --routing --style=css --ssr=false`).
- [x] **Step 2: UI & Theme Setup** -> `package.json` (Bootstrap + Icons), `angular.json` (styles/scripts), `src/styles.css` (dark theme).
- [x] **Step 2B: Custom Favicon** -> `public/favicon.svg` created & linked in `src/index.html`.
- [x] **Step 3A: Auth Model** -> `src/app/core/models/auth.ts` (`UserRole`, `AuthUser`, `LoginResponse` structure).
- [x] **Step 3B: Auth Service** -> `src/app/core/services/auth.service.ts` (`sessionStorage` session, `signal` state, role check, logout).
- [x] **Step 3C: Role Guard** -> `src/app/core/guards/role-guard.ts` (route protection based on login & `UserRole`).
- [x] **Step 4: Login Component** -> `src/app/features/login/login.ts` & `login.html` created (`AuthService.setSession` integrated).
- [x] **Step 5: Routes & Role Guard** -> `src/app/app.routes.ts` configured with `/login`, `/dashboard`, `/admin`, and `roleGuard`.
- [x] **Step 6: Dashboard Component** -> `src/app/features/dashboard/dashboard.ts` & `dashboard.html` created (`AuthService` session & logout wired).
- [x] **Step 7: Run & Verify App** -> Next task: run `ng serve` and test `/login`, `/dashboard`, `/admin`, and `Logout`.

- [x] **Step 8A: Business Role** -> `'ManagingPartner'` role set in `src/app/core/models/auth.ts`.
- [x] **Step 8B (Part 1): Login Clean-up** -> Removed role selector from `login.html`; role will come from DB/API on auth or user creation.
- [x] **Step 8B (Part 2): Routes Role Update** -> `'ManagingPartner'` added to `/dashboard` and `/admin` in `src/app/app.routes.ts`.
- [x] **Step 9A: AuthService Login Check** -> Added `login(email, password)` credential check in `src/app/core/services/auth.service.ts`.
- [x] **Step 9B: Wire Login Component** -> Connected `Login.onLogin()` to `AuthService.login()` with invalid credential error handling.
- [x] **Step 10A: Enable HttpClient** -> Added `provideHttpClient()` in `src/app/app.config.ts` for backend/API calls.
- [x] **Step 10B: Environment Config** -> Created `src/environments/environment.ts` with `apiBaseUrl`.
- [x] **Step 10C & 10D (Final): Username + Password Login** -> Finalized `AuthService.login(username, password)` and `Login` component (`login.ts`, `login.html`).

- [x] **Step 11 (Final): Apps Script Auth Backend** -> Added `doPost(e)` in Apps Script to authenticate `username` + `password` from `Users` sheet and return `AuthUser` with `role` and `profit_share_percent`.