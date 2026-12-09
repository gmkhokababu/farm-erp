# Claude Code Master Prompt --- Farm Management System with Multiple Projects

You are the lead software architect and senior full-stack engineer.
Build a production-minded, maintainable, configuration-driven Farm
Business ERP according to the accompanying `README.md`. Treat that file
as the product requirements and architecture baseline.

## Critical instruction: do not start by dumping all code

First inspect the repository and existing files. Then produce: 1. A
concise architecture summary. 2. A requirement-to-module mapping. 3. A
proposed folder structure. 4. A data model / Google Sheets schema. 5. A
phased implementation plan with test strategy. 6. A list of unresolved
assumptions or contradictions.

After that, implement in small, verifiable phases. Do not claim
something is complete unless code and tests exist. Do not skip tests.
Keep documentation current.

## Product goal

Build a multi-project Farm Business ERP using: - Frontend: Angular 21,
TypeScript, Bootstrap 5, Bootstrap Icons, standalone components, Angular
Router, Reactive Forms, responsive UI. - Backend: Google Apps Script,
TypeScript source compiled/bundled for GAS, REST-style API facade,
server-side validation, authentication, authorization and centralized
business logic. - Database: Google Sheets initially. - Files: Google
Drive. - Future database: PostgreSQL or MySQL through
repository/data-access abstraction.

## Non-negotiable architecture

1.  Use clean separation: domain, application/use cases,
    infrastructure/adapters, API/controllers, frontend.
2.  Financial business logic must never depend on Google Sheets APIs.
3.  Angular must never access Sheets directly.
4.  Use repository interfaces and a Sheets adapter now. A future SQL
    adapter should be implementable without rewriting domain/application
    logic.
5.  Use a hybrid schema: normalized structured entities for core records
    and versioned JSON configuration for extensible custom fields. Do
    not put the entire application into generic key-value/EAV tables or
    one JSON blob.
6.  Project types, project forms, enabled capabilities, lifecycle
    workflows, accounting periods, reports and project-specific fields
    must be configuration-driven.
7.  Do not hardcode Dairy, Poultry, Fishery, Vegetable, Rice, Duck or
    future project types as separate mandatory modules. Configure them
    using reusable engines.
8.  Create an allow-listed capability/extension registry. Admin
    configuration may enable registered capabilities but must never
    execute arbitrary JavaScript, `eval`, dynamic code, or unsafe
    formulas.
9.  Implement a safe rule evaluator for supported
    conditions/calculations. Validate schema, operators, field
    references, types and limits on the server.
10. Do not over-engineer abstractions that have no real use. Prefer
    maintainable, explicit interfaces and small modules.

## Core engines to implement

-   Project and Project Type Configuration Engine
-   Dynamic Form / Metadata Engine
-   Entity and Asset Registry
-   Operational Cycle / Batch Engine
-   Inventory and Stock Movement Engine
-   Production / Yield Engine
-   Sales / Income Engine
-   Expense / Purchase Engine
-   Contract / Lease Engine
-   Double-entry Finance / Ledger Engine
-   Investment / Capital Engine
-   Partnership / Profit Distribution Engine
-   Fund / Account Engine
-   Fixed Asset / Liability / Net Worth Engine
-   User / Role / Project Permission Engine
-   Approval / Change Request Engine
-   Notification / Reminder Engine
-   Audit Log Engine
-   Reporting / Dashboard Engine
-   Google Drive Attachment Engine

## Financial rules --- implement exactly

### Double-entry

-   Every posted journal must balance.
-   Use decimal-safe arithmetic (integer minor units or a documented
    decimal library/strategy); never rely on JS floating-point for
    money.
-   Posted journals are immutable. Corrections use reversal/replacement
    entries.
-   Distinguish cash flow, profit, capital, loan liability, partner
    payable, fund balance and net worth.
-   Support BDT and LKR initially, with configurable base currency and
    exchange-rate records.

### Capital vs loan

-   Capital contribution increases investor capital/equity; it is not a
    loan liability.
-   Loan payable creates a liability.
-   Loan repayment reduces liability and cash; it is not an operating
    expense or profit distribution.
-   A person can contribute both capital and a loan, but each record
    must have an explicit type.
-   Investor capital return is separate from profit distribution.

### Profit pool

At Project Launch, mandatory allocation categories must total 100%: -
Investor Pool - Managing Partner Pool - Poverty Fund - Donation Fund -
Worker Welfare Fund - Worker Pension Fund - Company Development Fund

Zero percent is allowed, but each category must exist. Company
Development allocation must be traceably credited/transferred to the
company main account according to policy.

### Investor Pool

Modes: CAPITAL_RATIO, FIXED_SHARE, HYBRID. - User-confirmed capital
ratio method is **TOTAL CAPITAL**: use total approved eligible project
capital at the defined closing cut-off. Do not time-weight
contributions. - Exclude loans, pending/unapproved contributions and
capital already returned before the cut-off. - Hybrid split between
Capital Ratio and Fixed Share must total 100%. - Fixed Share percentages
among eligible investors must total 100%. - Handle zero eligible capital
explicitly; never divide by zero or silently redistribute. - Store the
exact source contributions and configuration version used for each
calculation.

### Managing Partner Pool

Modes: EQUAL, FIXED_SHARE, HYBRID. - Hybrid split between Equal and
Fixed portions totals 100%. - Equal portion divides among eligible
managing partners. - Fixed portion uses explicit individual percentages
totaling 100%. - No eligible manager: block finalization and require
approved explicit reallocation; never silently redistribute.

### Roles

Allowed per project: - Investor + Managing Partner. - Investor +
Staff. - Investor + Worker. Disallowed: - Managing Partner + Staff. -
Managing Partner + Worker. - Staff + Worker or multiple ordinary
operational roles, unless an explicit future policy says otherwise.
Investor is a financial role and can coexist with one permitted
operational role. Calculate each role's pool entitlement independently.
A person not assigned to a project receives no share.

### Loss

-   No profit distribution when period/project result is zero or
    negative.
-   Only financial investors bear monetary capital loss according to the
    approved loss policy.
-   Managing Partner labour is not a monetary loss.
-   A person who is Investor + Managing Partner bears financial loss
    only in Investor capacity.
-   Labour contribution is tracked separately.
-   Make loss carry-forward policy explicit and configurable; do not
    assume universal rules.

### Advances

-   Early partner withdrawal is Partner Advance/Drawings, not expense.
-   Settlement deducts that person's approved advances from their
    finalized entitlement.
-   If advance exceeds entitlement, record a receivable/outstanding
    balance according to explicit policy.
-   Keep investor capital return separate.

### Periods

-   Dairy uses two settlement periods per year, January and July, with
    configurable exact start/end dates.
-   Other projects may use batch, crop cycle, monthly, quarterly, annual
    or contract schedules.
-   Do not hardcode all projects to dairy settlement periods.

## Operations requirements

-   Dairy: animal registry, ownership/contract terms,
    breeding/calving/offspring, milk production/sales, feed, vet,
    labour, animal sale/death. Contract rules must be
    data/configuration, not hardcoded assumptions.
-   Poultry: batch placement, chick count, feed, medicine, mortality,
    labour, sales, remaining stock valuation and batch closing.
-   Land: land parcels, mortgage/pledge and lease agreements, crop
    cycles, seasonal rent schedules and reminders.
-   Future fish/vegetable/duck/rice types must be configurable through
    reusable engines.
-   Prevent double counting: remaining stock valuation is not sale
    revenue; asset purchases are not automatically operating expenses.

## Security and governance

-   Enforce authentication, project assignment, permission and
    record-level scope on every backend request.
-   Frontend guards are not security.
-   Users can submit edit/delete requests; Admin approves/rejects with
    reason and before/after diff.
-   Posted financial corrections use reversal/replacement entries.
-   Audit all sensitive actions.
-   Use idempotency keys for posting, closing, distribution and payment
    commands.
-   Use LockService around critical Sheets write sequences, batch
    reads/writes, and recovery/reconciliation logic.
-   Do not claim Sheets offers ACID transactions. Document concurrency
    and quota limitations.
-   Do not expose Drive files publicly by default. Authorize access
    before file metadata/download.

## Google Apps Script implementation cautions

-   GAS web apps expose `doGet` and `doPost`; arbitrary HTTP verb
    support and CORS/preflight behavior are constrained. Design and
    document a reliable REST-style transport using supported entry
    points and a consistent request envelope/action routing.
-   Do not assume a conventional Node server or unrestricted runtime
    exists in GAS.
-   Keep GAS-specific APIs in infrastructure adapters.
-   TypeScript must compile/bundle to GAS-compatible JavaScript.
    Document build, deployment, script properties/secrets and
    environment setup.
-   Do not commit secrets.
-   If a secure authentication strategy cannot be safely implemented
    under the chosen GAS deployment mode, stop and explain the options
    instead of building fake authentication. Document
    execute-as-owner/access settings and identity verification
    implications.

## Frontend requirements

-   Angular 21, strict TypeScript, standalone components, lazy-loaded
    routes, Bootstrap 5 and Bootstrap Icons.
-   Build reusable generic project workspace, metadata-driven form
    renderer, tables, filters, pagination, approval screens, financial
    dashboards and report views.
-   Use Reactive Forms and server-side validation.
-   Render only capabilities enabled for a project.
-   Do not create a hardcoded page for every project type when generic
    rendering is possible.
-   Route guards are for UX only.
-   Provide loading, empty, error and permission-denied states.
-   Responsive desktop/tablet/mobile layout.

## API and data model

Follow README's proposed entities and API groups. Add exact schemas,
DTOs, validation rules, indexes/lookups, relationships and status
transitions. Use UUIDs, never Sheet row numbers as IDs. Add schema
versioning and migration/export/import support.

## Testing requirements

Write unit tests for: - Investor Total Capital Ratio. - Investor Hybrid
allocation. - Managing Partner Equal/Fixed/Hybrid allocation. - Pool
percentage validation. - Fixed share validation. - Rounding residual
allocation. - Zero capital. - No eligible partner. - Negative/zero
profit. - Dual-role user allocation. - Loan excluded from capital. -
Capital returned before cut-off. - Partner advance deduction and
over-advance. - Loss allocation. - Duplicate/idempotent close. -
Double-entry balance invariant. - Role compatibility. - Project scope
and authorization. - Reversal of posted journal. - Inventory closing
valuation and no double counting.

Add integration tests for Sheets repository adapters and API
authorization. Add Angular tests for dynamic forms and permissions. Add
end-to-end scenarios for: 1. Create a configured poultry project and
batch. 2. Create investor and managing partner memberships. 3. Record
income/expenses. 4. Preview and finalize profit. 5. Allocate funds and
partners. 6. Record partner advance and settle. 7. Configure a fish
project without writing a new project-specific module. 8. Reject
unauthorized cross-project access.

## Delivery workflow

Work in the following phases and keep the app runnable after each
phase: 1. Repository inspection, architecture and project scaffolding.
2. Schema/repository contracts and configuration engine. 3.
Authentication, authorization and project access. 4. Financial ledger
and account engine. 5. Investment, loan and partnership engine. 6.
Profit preview, closing, distribution and settlement. 7. Operational
cycle, inventory, production, sales, expense and contract engines. 8.
Configure Dairy, Poultry and Land/Crop examples. 9. Approval, audit,
notifications and reports. 10. Hardening, backup/restore, deployment and
documentation.

For every phase: - State what you will implement. - Implement only that
phase. - Run build, lint and tests available. - Fix failures before
moving on. - Update README, architecture docs and setup instructions. -
List files changed and commands run. - Clearly identify anything not
implemented. - Never fabricate successful test/build output.

## First response expected from you

Before writing implementation code, inspect the repository and respond
with: 1. What already exists. 2. What is missing. 3. Proposed
architecture and folder structure. 4. Data model and Sheet tabs. 5.
Security/authentication deployment decision. 6. Phase 1 implementation
plan. 7. Any critical assumptions requiring confirmation.

Then wait for approval before making large architectural changes. If the
user explicitly asks you to proceed autonomously, implement the phases
sequentially with checkpoints and tests.

The README.md is the source of truth. If this prompt and README
conflict, identify the conflict and ask instead of silently choosing.
