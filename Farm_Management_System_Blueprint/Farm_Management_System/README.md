# Farm Management System with Multiple Projects

## Final Product, Architecture & Technical Specification

**Document status:** Baseline specification for implementation\
**Initial stack:** Angular 21 + Google Apps Script + Google Sheets +
Google Drive\
**Future database target:** PostgreSQL or MySQL\
**Product type:** Configuration-driven, modular, multi-project Farm
Business ERP

------------------------------------------------------------------------

## 1. Product Vision

Build a maintainable Farm Business ERP that tracks all business
projects, investments, income, expenses, assets, liabilities, inventory,
production, partners, profit/loss, funds, approvals, and the owner's
overall net worth.

The system must support current operations (dairy cattle and poultry)
and future operations (duck farming, fish farming, vegetable
cultivation, rice and other crops, land leasing, and new project types)
without requiring new hardcoded Angular pages, Google Sheets, or backend
modules for every ordinary new project type.

The key architectural principle is:

> Build a small number of stable, reusable business engines. Configure
> project types, fields, workflows, accounting policies, and reports as
> data. Add code extensions only when a genuinely new business
> capability cannot be represented by existing engines.

Do not over-engineer a universal system that makes every field an
unstructured JSON blob. Use a **hybrid model**: normalized tables/sheets
for core financial, identity, relationship, inventory, and operational
records; versioned JSON schema/configuration for extensible
project-specific fields and presentation.

## 2. Core Product Requirements

### 2.1 Multi-project management

-   One organization/business can manage many independent projects.
-   Projects are created dynamically from configurable Project Types.
-   Every project has its own lifecycle, members, investment records,
    accounts/sub-ledgers, income, expenses, assets, liabilities,
    operational records, and reports.
-   A user only sees projects explicitly assigned to them, subject to
    permissions.
-   Projects can be ongoing, seasonal, batch-based, cycle-based, or
    contract-based.
-   A project may contain sub-projects, batches, crop cycles, ponds, or
    production cycles where appropriate.
-   A project can be closed only after required operational, stock,
    financial, and settlement checks pass.

### 2.2 Dynamic Project Type Builder

Admin can configure a Project Type without code changes: - Name, code,
description, category. - Enabled reusable capabilities/modules. - Custom
fields and field groups. - Field types, required/optional, validation,
defaults, visibility, and display order. - Lifecycle states and allowed
transitions. - Operational cycle strategy: continuous, batch, seasonal,
contract, or one-off. - Inventory/production tracking options. -
Accounting period policy. - Profit distribution configuration
defaults. - Report definitions and dashboard widgets. - Reminder rules.

Examples: - Dairy farm: livestock entities, milk production, breeding
events, animal sales. - Poultry: batches, mortality, feed, medicine,
batch sales and batch closing. - Fish farming: ponds, stocking, feed,
sampling, harvest and sales. - Vegetable/rice farming: land/plot, crop
cycle, input usage, harvest and sales. - Land leasing: land parcel,
lease contract, seasonal rent schedule and reminders.

These examples must be configured using reusable engines and schemas. Do
not create hardcoded `LivestockRecords`, `PoultryBatches`,
`FishFarmingRecords`, etc. as the only way to support each business
type.

### 2.3 Reusable engines

Implement these reusable capabilities: 1. Project Engine 2. Project Type
/ Configuration Engine 3. Entity & Asset Registry 4. Operational Cycle /
Batch Engine 5. Inventory & Stock Movement Engine 6. Production / Yield
Engine 7. Sales & Income Engine 8. Expense & Purchase Engine 9. Contract
& Lease Engine 10. Finance / Double-entry Ledger Engine 11. Investment &
Capital Engine 12. Partnership & Profit Distribution Engine 13. Fund &
Account Engine 14. Asset, Liability & Net Worth Engine 15. Approval &
Change Request Engine 16. Notification & Reminder Engine 17. Audit Log
Engine 18. Reporting & Dashboard Engine 19. Document / Google Drive
Attachment Engine 20. User, Role & Project Permission Engine

The frontend should render configured modules and forms from metadata.
The backend must validate every submitted field and permission
independently; frontend validation is not security.

### 2.4 Current business scenarios

#### Dairy / cattle

-   Track individual animals where necessary: animal ID, type, sex,
    ownership type, purchase/contract details, estimated value, health,
    breeding, calving, offspring, milk production, sale, death, and
    status.
-   Support owned animals and contract/lease-like arrangements.
-   Contract terms must be configurable per agreement, not hardcoded
    globally. Example terms: first calf belongs to the farm; if the cow
    is infertile, apply an agreed valuation and share; later offspring
    may be shared 50/50 according to contract.
-   Track milk production and milk sales as aggregate production
    records, while retaining animal-level production when configured.
-   Track feed, veterinary, labour, transport, shed and other costs.
-   Track shed/construction as capital expenditure or fixed asset where
    appropriate, not automatically as an ordinary expense.
-   Dairy project profit settlement is twice yearly, in January and
    July, with configurable period boundaries and closing rules.

#### Poultry

-   Batch-based operations. Example: place 30 chicks into a batch.
-   Track chick purchase, feed, medicine, utilities, labour, mortality,
    stock adjustments, sales, remaining birds, and closing valuation.
-   Each batch/cycle can be an independent project or a child cycle
    under a parent poultry project.
-   Calculate batch profitability using recognized income, expenses, and
    closing stock valuation. Avoid counting remaining birds as both sale
    income and closing inventory.

#### Future projects

-   Duck, fish, vegetables, rice, other crops, orchards, beekeeping,
    land lease and other project types should be configurable using
    existing capabilities.
-   A new project type should normally require admin configuration, not
    new code.
-   If a new operational capability is truly needed, implement it as a
    versioned extension/plugin registered through a controlled developer
    registry.

### 2.5 Land management

-   Maintain land parcels with unique IDs, location/description, area
    and unit, owner, ownership/possession type, agreement documents, and
    status.
-   Support mortgaged/pledged land arrangements, land cultivated by the
    business, and land leased to others.
-   Store contracts, start/end dates, payment schedules, seasonal rent,
    received/unreceived amounts, reminders and renewal dates.
-   Track crops by land parcel and crop cycle: crop, season, planting
    date, inputs, labour, harvest, sales and closing.
-   Land purchased personally by an investor must be distinguishable
    from company-owned assets and from land merely under mortgage/lease.
    Ownership and beneficial interest must be explicit.
-   Land purchase is not automatically a project operating expense.
    Record ownership and the corresponding capital/asset treatment
    correctly.

## 3. Financial Architecture

### 3.1 Accounting principles

Use a double-entry accounting model as the financial source of truth. -
Every posted journal must balance: total debits = total credits. - Use
immutable posted journal entries. Correct errors using reversal and
replacement entries, never silent edits/deletes. - Draft transactions
may be edited according to permission. - Store original currency,
original amount, exchange rate, base currency amount, transaction date,
posting date, and exchange-rate source where relevant. - Support at
least BDT and LKR initially, with configurable organization base
currency. - Separate cash flow, accounting profit, capital, debt,
partner payable, fund balances, and net worth. - Use decimal-safe
integer minor units or a documented decimal strategy. Never use binary
floating-point for financial arithmetic. - Store timestamps in a
consistent format and display in configured timezone.

### 3.2 Account categories

Support configurable chart of accounts, including: - Cash and bank
accounts. - Project cash/bank sub-ledgers. - Accounts receivable. -
Inventory. - Biological assets / livestock where applicable. - Fixed
assets and accumulated depreciation. - Accounts payable. - Loans
payable. - Investor capital/equity. - Partner advances/drawings. -
Revenue accounts. - Operating expense accounts. - Fund accounts and fund
liabilities/payables. - Profit distribution payable. - Owner's equity
and retained earnings.

Each required fund must have its own account/ledger: - Poverty fund. -
Donation fund. - Worker welfare fund. - Worker pension fund. - Company
development fund. - Company development allocation must ultimately be
transferred/credited to the company's main account according to the
configured accounting policy, with a traceable source and destination.

### 3.3 Investment versus loan

Never treat these as the same transaction: - **Capital contribution:**
increases the contributor's investment/equity balance; it is not a
company loan liability. - **Loan payable:** creates a liability owed by
the company/person to the lender. - Repayment of a loan reduces the loan
liability and cash; it is not an operating expense or profit
distribution. - A family member (e.g. father) may make both capital
contributions and loans. Each contribution must be explicitly classified
and approved. - Investor capital return is separate from profit share.
Returning capital must not be classified as profit.

### 3.4 Project profit calculation

Profit calculation must be policy-driven and period-based: 1. Validate
the period and project scope. 2. Collect posted, approved income and
expense journal entries. 3. Apply inventory/biological asset closing
valuation where configured. 4. Apply depreciation and approved
accrual/adjustment policies. 5. Calculate operating result. 6. Apply
prior-period loss/carry-forward rules if the project contract specifies
them. 7. Determine distributable profit only after required
reserves/adjustments. 8. If the result is zero or negative, do not
create positive profit distribution. 9. Produce a preview with a full
calculation breakdown. 10. Require authorized approval to
finalize/close. 11. Generate immutable allocation and settlement
records.

Do not calculate profit simply as cash received minus cash paid. Handle
unpaid receivables/payables and closing stock consistently according to
the selected accounting policy.

### 3.5 Profit allocation pools

At project launch, configure mandatory allocation categories. The
percentages must total exactly 100%: - Investor Pool. - Managing Partner
Pool. - Poverty Fund. - Donation Fund. - Worker Welfare Fund. - Worker
Pension Fund. - Company Development Fund.

A pool may be 0%, but it must exist in the configuration. Reject launch
if percentages do not total 100%.

The allocation configuration is versioned and frozen at launch. Changes
require an approved new version with effective date and must never
rewrite historical finalized periods.

### 3.6 Hybrid Investor Pool

Investor Pool supports three modes: - `CAPITAL_RATIO` - `FIXED_SHARE` -
`HYBRID`

The selected project mode is configurable. For HYBRID, configure the
internal split between Capital Ratio Portion and Fixed Share Portion.
These internal percentages must total 100%.

**Confirmed user policy: Total Capital Method.** - Capital Ratio is
based on each eligible investor's total approved project capital
contributions at the defined allocation cut-off. - Time invested is not
considered. - Do not use time-weighted capital. - Define and expose the
cut-off policy (recommended: contributions posted and not returned
before the accounting period closing cut-off). - Do not include loans as
investor capital. - Do not include unapproved/pending contributions. -
If capital is returned before the cut-off, reduce eligible capital
accordingly. - If total eligible capital is zero, the Capital Ratio
portion must be handled by an explicit configured fallback or blocked
for admin resolution; never divide by zero. - Fixed Share percentages
among eligible investors must total 100% of the Fixed Share portion.

Example: Investor Pool = 50,000; Hybrid split = 70% Capital Ratio and
30% Fixed Share. Eligible capital: A=60,000, B=30,000, C=10,000. Capital
portion=35,000 and fixed portion=15,000. Capital allocation A=21,000,
B=10,500, C=3,500. If fixed percentages are 50/30/20, fixed allocation
A=7,500, B=4,500, C=3,000.

### 3.7 Hybrid Managing Partner Pool

Managing Partner Pool supports: - `EQUAL` - `FIXED_SHARE` - `HYBRID`

For HYBRID, configure Equal Portion and Fixed Share Portion, totaling
100%. - Equal portion is divided equally among eligible managing
partners. - Fixed portion uses individually agreed percentages that
total 100%. - A partner can be included in both portions without double
counting the same pool money. - If there are no eligible managing
partners, block finalization and require an explicit approved
reallocation policy. Do not silently redistribute.

### 3.8 Partner roles and eligibility

A person can have multiple project memberships, but enforce
compatibility rules per project: - Investor + Managing Partner:
allowed. - Investor + Staff: allowed. - Investor + Worker: allowed. -
Managing Partner + Staff: prohibited. - Managing Partner + Worker:
prohibited. - Staff + Worker or other ordinary staff roles together:
prohibited unless a future approved role policy explicitly permits it. -
Investor is an additional financial role and may coexist with one
permitted operational role. - The same person may be Investor only,
Managing Partner only, Staff only, or Investor plus one permitted
operational role. - Eligibility for each pool is independent. If a
person is Investor + Managing Partner, calculate each role's allocation
separately. - A non-member of a project receives no share from that
project. - Labour contribution of a Managing Partner is not a salary
expense unless separately contracted under an approved policy.

### 3.9 Loss policy

-   No positive profit distribution when a project has a loss.
-   Financial loss is allocated only to financial investors according to
    the approved loss policy and their eligible capital ratio, unless a
    project contract specifies another lawful/approved allocation.
-   A non-investing Managing Partner does not bear monetary capital loss
    for labour contribution.
-   A person who is both Investor and Managing Partner bears financial
    loss only in their Investor capacity.
-   Record labour contribution and operational performance separately;
    do not invent a monetary debt for unpaid partner labour.
-   Loss carry-forward and capital impairment must be explicit project
    policies. Do not assume all projects use the same rule.

### 3.10 Partner advances and settlement

-   Money withdrawn by a partner before closing is a Partner
    Advance/Drawings, not an operating expense.
-   At settlement: net payable = finalized role-based profit
    entitlement + other approved payable adjustments - advances -
    withholding/approved deductions.
-   Keep investor capital return separate from profit settlement.
-   Track advances by person, project, role, date, account, approval,
    and repayment/adjustment status.
-   If advance exceeds final entitlement, create an outstanding
    receivable/partner balance; do not silently make the payable
    negative without a defined policy.

### 3.11 Dairy settlement calendar

-   Dairy project uses two settlements per year: January and July.
-   Store exact period start/end dates and closing status.
-   Other project types may use batch close, cycle close, seasonal
    close, monthly, quarterly, or annual accounting policies configured
    per project type/project.
-   Do not hardcode all projects to the dairy calendar.

## 4. Users, Permissions, Approval and Audit

### 4.1 Access control

Implement role-based access plus project-level scope: - System Admin. -
Organization Admin. - Project Admin/Manager. - Managing Partner. -
Investor. - Staff. - Worker. - Read-only/auditor role as needed.

Roles are not sufficient by themselves. Enforce permission + project
assignment + record scope on the backend for every request.

### 4.2 Data operations

-   Assigned users can view only assigned projects and permitted
    records.
-   Users can submit allowed operational records and expense/income
    requests according to assigned permission.
-   Ordinary users cannot permanently delete financial or operational
    records.
-   Edit/delete requests go to an approval queue.
-   Admin can compare old/new values, approve or reject, and add a
    reason.
-   Approved corrections to posted financial records must use
    reversal/replacement journal entries.
-   Maintain full audit trail: actor, timestamp, action, entity, record
    ID, before/after snapshot or safe diff, reason, approval,
    correlation/request ID.

### 4.3 Notifications and reminders

-   New approval request notification.
-   Approved/rejected request notification.
-   Contract and lease payment reminders.
-   Seasonal rent reminders (e.g. two seasons per year where
    configured).
-   Project closing reminders.
-   Dairy January/July closing reminders.
-   Inventory/stock alerts where configured.
-   Notification delivery may initially be in-app; email can be a later
    optional integration.

## 5. Asset, Liability and Net Worth

Dashboard must distinguish: - Cash and bank balances. - Accounts
receivable. - Inventory. - Livestock/biological assets. - Land and fixed
assets. - Loans and accounts payable. - Partner payables. - Investor
capital/equity. - Fund balances. - Retained earnings. - Net
worth/equity.

Net worth must be calculated from a documented balance-sheet policy, not
by adding project profit to cash. Avoid double-counting personally owned
assets, company assets, leased/mortgaged land, and investor capital.

## 6. Technical Stack

### Frontend

-   Angular 21.
-   TypeScript.
-   Bootstrap 5.
-   Bootstrap Icons.
-   Responsive desktop/tablet/mobile UI.
-   Angular standalone components.
-   Angular Router with lazy-loaded feature routes.
-   Reactive Forms.
-   Typed API clients and DTOs.
-   Route guards for user experience only; never rely on guards for
    security.
-   Reusable dynamic form renderer driven by validated metadata.
-   Reusable data table, filters, pagination, confirmation, approval and
    notification components.
-   Avoid one component per project type when a generic configured
    component can render it.

### Backend

-   Google Apps Script (GAS).
-   TypeScript source compiled/bundled to GAS-compatible JavaScript.
-   REST-style API facade using supported GAS web app entry points
    (`doGet`/`doPost`); document the transport constraints and use a
    consistent action/resource envelope where arbitrary HTTP verbs are
    not directly available.
-   Centralized business logic and server-side validation.
-   Authentication and authorization.
-   Repository interfaces and Google Sheets adapters.
-   LockService for critical concurrent writes.
-   Batch reads/writes; avoid per-cell/per-row loops where possible.
-   Idempotency keys for financial commands and closing/distribution
    operations.
-   Structured logs and error responses.
-   No business logic in spreadsheet adapter classes.
-   No direct browser-to-Sheets access.

### Database

Initial: Google Sheets. Future: PostgreSQL or MySQL. - One logical table
per Sheet for normalized core entities. - Stable UUIDs; never use row
numbers as IDs or foreign keys. - Header/schema version validation. -
Repository interfaces and adapters. - Migration/export/import
utilities. - Keep spreadsheet-specific operations in infrastructure
layer only. - Use a hybrid schema: normalized core tables plus versioned
JSON configuration/custom attributes for extensibility. - Do not use an
unrestricted EAV model for all data. - Consider Google Sheets quotas,
execution time, concurrency, and data volume. Include archival/partition
strategy and a documented migration threshold/plan.

### File storage

Google Drive for receipts, invoices, contracts, payment proof and
attachments. - Store Drive file ID, metadata, owner/project reference,
MIME type, size, checksum if feasible, uploaded by, and timestamp in
database. - Validate file type and size. - Do not expose public Drive
links by default. - Enforce authorization before serving file metadata
or download access.

## 7. Proposed Data Model

Create schema documentation and sheet definitions for at least:

### Identity and access

-   Users
-   Roles
-   Permissions
-   RolePermissions
-   UserRoleAssignments
-   ProjectMembers
-   Sessions/RefreshTokens or an appropriate secure GAS-compatible
    session model

### Project configuration

-   ProjectTypes
-   ProjectTypeVersions
-   ProjectTypeCapabilities
-   ProjectTypeFields
-   ProjectTypeWorkflows
-   ProjectTypeReports
-   Projects
-   ProjectConfigVersions
-   ProjectCustomData (only for approved extensible fields)

### Operations

-   Entities
-   EntityTypes
-   EntityAttributes
-   OperationalCycles
-   OperationalRecords
-   InventoryItems
-   InventoryMovements
-   ProductionRecords
-   SalesRecords
-   Contracts
-   ContractSchedules
-   LandParcels
-   Attachments

### Finance

-   Accounts
-   AccountGroups
-   Transactions
-   JournalEntries
-   LedgerEntries
-   AccountingPeriods
-   PeriodClosings
-   Investments
-   CapitalMovements
-   Loans
-   LoanRepayments
-   ProjectFinancialConfigs
-   ProfitPoolConfigs
-   ProfitAllocations
-   ProfitDistributionDetails
-   LossAllocations
-   PartnerAdvances
-   PartnerSettlements
-   FundTransfers
-   FixedAssets
-   DepreciationEntries

### Governance

-   ApprovalRequests
-   ApprovalDecisions
-   Notifications
-   AuditLogs
-   IdempotencyRecords
-   SchemaMigrations

For each entity define: - Primary key (UUID). - Foreign keys /
relationship fields. - Required fields. - Validation. - Created/updated
metadata. - Status and lifecycle. - Soft deletion only where
appropriate; financial journals are immutable. - Index strategy / lookup
strategy suitable for Sheets and future SQL.

## 8. API Requirements

Document endpoint contracts and DTOs. Suggested resource groups: -
`/auth` - `/users` - `/projects` - `/project-types` -
`/project-configurations` - `/entities` - `/cycles` - `/inventory` -
`/production` - `/sales` - `/contracts` - `/finance/accounts` -
`/finance/transactions` - `/finance/ledger` - `/investments` -
`/loans` - `/profit/preview` - `/profit/close` -
`/profit/distributions` - `/partners/advances` -
`/partners/settlements` - `/funds` - `/assets` - `/approvals` -
`/notifications` - `/reports` - `/attachments`

Each command must validate authentication, project access, permission,
payload schema, business invariants and idempotency where applicable.

Provide consistent response envelope, error codes, pagination,
filtering, sorting, and request correlation IDs.

## 9. UI / Navigation Requirements

Suggested application navigation: - Dashboard - Projects - All
Projects - Project Type Builder - Project Workspace - Finance -
Accounts - Transactions - Ledger - Investments - Loans - Profit & Loss -
Profit Distribution - Settlements - Funds - Operations - Entities -
Cycles / Batches - Inventory - Production - Sales - Contracts / Land -
People - Users - Partners - Project Assignments - Governance - Approval
Requests - Notifications - Audit Logs - Reports - Settings

Project Workspace should render enabled capabilities and configured
fields. Provide project-specific dashboards without hardcoding each
project type.

## 10. Non-functional Requirements

-   Maintainability and modularity over premature abstraction.
-   Strict TypeScript types.
-   Clear separation of domain, application, infrastructure and API
    layers.
-   No circular dependencies.
-   Unit tests for financial calculations and role compatibility.
-   Integration tests for repository adapters and API authorization.
-   End-to-end tests for core workflows.
-   Financial test cases for rounding, zero capital, negative profit,
    partial capital return, advances exceeding entitlement, duplicate
    closing, concurrent writes, and multiple roles.
-   Auditability and reproducibility of finalized calculations.
-   Accessible, responsive UI.
-   Error handling that does not expose secrets or stack traces to
    ordinary users.
-   Backup, restore and data export procedures.
-   Environment-specific configuration; no secrets committed to source
    control.

## 11. Implementation Phases

1.  **Foundation:** repository, project structure, coding standards,
    schema versioning, configuration, authentication, users, roles and
    project scope.
2.  **Project Configuration Engine:** Project Type Builder, capability
    registry, dynamic fields, workflow configuration and project
    workspace.
3.  **Financial Core:** chart of accounts, transactions, double-entry
    ledger, investments, loans, multi-currency and reconciliation.
4.  **Partnership Engine:** hybrid investor and managing partner
    allocation, total-capital method, funds, advances, loss and
    settlement.
5.  **Operational Engines:** entity registry, cycles/batches, inventory,
    production, sales, expense, contracts and reminders.
6.  **Initial Configurations:** configure Dairy, Poultry and Land/Crop
    examples using the engines.
7.  **Governance:** approvals, audit logs, notifications and access
    reviews.
8.  **Reporting:** project P&L, cash flow, balance sheet, partner
    ledger, fund ledger and net worth.
9.  **Hardening:** tests, backup/restore, deployment, monitoring,
    documentation and migration rehearsal.

## 12. Definition of Done

The initial release is not complete until: - Admin can create a new
project type and launch a project without code changes for supported
capabilities. - Dairy, Poultry and Land/Crop are demonstrated through
configuration rather than dedicated hardcoded project modules. - A new
Fish Farming or Vegetable Farming project can be configured using
existing engines. - Project members only access assigned projects. - All
posted financial entries balance. - Investor Hybrid calculation uses
Total Capital Method. - Managing Partner Hybrid calculation supports
Equal + Fixed portions. - Investor and Managing Partner roles are
calculated independently for a dual-role person. - Loans, capital
contributions, advances, expenses and capital returns are distinct. -
Profit preview is reproducible and finalization is idempotent. -
Approval and audit trails work. - Project closing and fund balances
reconcile. - Repository interfaces isolate Google Sheets. -
Documentation explains how to replace Sheets with PostgreSQL/MySQL. -
Automated tests cover critical financial and permission rules.

## 13. Important Design Constraints

1.  Do not hardcode project types, project-specific forms, profit
    percentages, lifecycle steps, or accounting periods.
2.  Do not let Angular access Google Sheets directly.
3.  Do not place business logic in Google Sheets repository adapters.
4.  Do not store all business records as opaque JSON.
5.  Do not let project configuration execute arbitrary JavaScript or
    formulas.
6.  Use a safe, allow-listed rule/condition evaluator for configurable
    calculations.
7.  Do not silently reallocate missing investor/manager pool shares.
8.  Do not treat loan repayment, capital return, partner advance, or
    fund transfer as operating expenses.
9.  Do not delete posted financial records.
10. Do not claim strong database transaction guarantees from Google
    Sheets; implement locking, idempotency, append-only journals,
    reconciliation and recovery procedures.
11. Deliver working, tested increments. Do not generate a huge untested
    code dump.
12. If a requirement is ambiguous or has legal/accounting implications,
    document the assumption and ask before implementing irreversible
    policy.

------------------------------------------------------------------------

# Appendix A --- Initial Configuration Examples

These are examples, not hardcoded project types.

### Dairy configuration

Capabilities: entity registry, production, inventory, expense, sales,
contracts, finance, partnership, reports, reminders.\
Cycle: continuous operation with January/July accounting settlement.\
Entities: animal.\
Records: milk production, breeding, calving, veterinary event, animal
sale.\
Custom contract fields: ownership terms, offspring share, infertility
settlement terms.

### Poultry configuration

Capabilities: batch/cycle, inventory, production, mortality, expense,
sales, finance, partnership, reports.\
Cycle: batch.\
Entity: poultry batch.\
Records: placement, feed consumption, medicine, mortality, weight
sample, sale, closing stock.

### Land and crop configuration

Capabilities: land registry, contract, seasonal cycle, inventory,
production, expense, sales, finance, reminders.\
Cycle: seasonal/crop cycle.\
Entities: land parcel and crop plot.\
Records: lease payment, mortgage/pledge agreement, planting, input
application, labour, harvest, sale.

### Fish configuration

Capabilities: entity registry, cycle, inventory, production, expense,
sales, finance, partnership, reports.\
Cycle: pond/culture cycle.\
Entities: pond.\
Records: stocking, feed, water/health check, mortality, sampling,
harvest, sale.

### Vegetable configuration

Capabilities: land/plot, crop cycle, inventory, production, expense,
sales, finance, reports.\
Cycle: crop cycle.\
Entities: plot.\
Records: sowing, transplanting, fertilizer, pesticide, labour, harvest,
sale.

------------------------------------------------------------------------

# Appendix B --- Financial Calculation Invariants

-   Allocation pool percentages sum to 100%.
-   Hybrid internal percentages sum to 100%.
-   Fixed-share percentages within the eligible group sum to 100%.
-   Equal allocation divides only among eligible members.
-   Capital-ratio allocation uses approved eligible capital at the
    documented cut-off.
-   Capital ratio ignores time invested.
-   Loans are excluded from investor capital.
-   Total allocation equals the pool amount after documented rounding.
-   Rounding residual is assigned by a deterministic documented rule.
-   No distribution is generated for a loss period.
-   A dual-role user may receive separate investor and manager
    entitlements.
-   Partner advance is deducted only from the correct person's finalized
    payable.
-   Finalized closing cannot be duplicated.
-   Every allocation can be traced to source transactions and
    configuration version.
