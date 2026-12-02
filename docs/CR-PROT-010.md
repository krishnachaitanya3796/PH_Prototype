# CR-PROT-010 — End-to-End VAT-Inclusive Calculation Engine

**Status:** Approved for implementation (isolated feature branch / Preview only)  
**Baseline commit:** `6ee0e47f0fac13c1ecd546f80dc47d3fd16442c6`  
**Implementation branch:** `cr-prot-010-implementation`  
**Production deployment:** Not authorised. A separate explicit approval is required.

## 1. Recorded user decisions

| Decision | Approved value | Binding implementation rule |
|---|---|---|
| Implementation scope | **All** | Implement the full scope in this CR, including credit notes and foreign-currency/FX handling. |
| SC/PWD validation | **Strict** | Reject an invoice when both Senior Citizen (SC) and PWD discount amounts are present. Do not permit separate non-overlapping allocations to bypass this invoice-level rule. |
| Unverified legal policies | **Config** | Build policy/configuration points for unverified rules, but keep those rules disabled by default and unavailable for production use until supported by authoritative BIR material and approved. |

These decisions were supplied by the user on 2 December 2026 and supersede any alternative choices discussed during assessment.

## 2. Objective

Replace the prototype's fragmented and inconsistent invoice calculations with one auditable, deterministic calculation engine. Preserve the existing user interface, workflows and working functionality unless a change is necessary to expose or validate a required computation.

## 3. Approved scope

1. Decimal-based monetary arithmetic and an explicit rounding policy.
2. VAT-inclusive input handling and VAT extraction for VATable sales.
3. Line-level tax classifications and mixed VATable, zero-rated and VAT-exempt invoices.
4. Separate calculation treatment for SC, PWD, Solo Parent, NAAC and MOV benefits, subject to policy enablement and eligibility configuration.
5. Regular discounts, statutory discounts and promotional discount interaction, with no double deduction.
6. Strict invoice-level SC/PWD mutual-exclusion validation.
7. Government transactions and withholding tax calculations, including EWT, VAT withholding and percentage-tax withholding, with rates/bases controlled by verified policy configuration.
8. Separate Gross Amount Due and final Total Amount Due.
9. Full and partial credit notes, reversals, original-invoice linkage and remaining-balance controls.
10. Foreign currency conversion and frozen exchange-rate handling.
11. One immutable calculation result/snapshot consumed by invoice screens, summaries, preview, PDF/print, reports and the BIR payload adapter.
12. Calculation policy versioning, reconciliation checks, regression tests and historical invoice protection.

## 4. Architecture and calculation rules

Use the flow:

`Invoice input → normalisation and validation → central Decimal calculation engine → immutable calculation result → output adapters`

Expected components include money/decimal helpers, tax and discount policy configuration, allocation/eligibility validation, line calculator, invoice aggregator, withholding calculator, credit-note calculator, currency converter, reconciliation validator and output mappers.

All presentation and export surfaces must read the same calculation result. They must not independently recalculate totals.

For VAT-inclusive VATable amount after regular discount, the working calculation is:
- VAT-exclusive base = round2(net VAT-inclusive amount / 1.12)
- VAT = VAT-inclusive amount − rounded base

For statutory VAT-exempt portions, calculate only the eligible portion under the enabled policy; do not reclassify the entire invoice as VAT-exempt merely because a statutory discount exists. Statutory discount is deducted once.

Maintain separate values for:
- VATable sales, VAT amount, zero-rated sales and VAT-exempt sales
- statutory discounts and other discounts
- Gross Amount Due
- each withholding component
- final Total Amount Due

Credit notes must reverse the original invoice's applicable components using the original invoice's frozen policy snapshot and must not exceed the remaining reversible balance. FX conversion must retain the applied rate and conversion snapshot.

## 5. Legal and policy guardrails

- Rules that remain unverified (including NAAC/MOV tax treatment, government withholding bases/rates, non-VAT percentage-tax withholding, rounding convention, FX convention, service-charge treatment, promotional-discount interaction, beneficiary allocation and Solo Parent / 5% benefit conditions) must be represented as configurable policy entries.
- Unverified policy entries must be **disabled by default**. Do not silently activate them or present them as confirmed BIR requirements.
- Do not invent or change BIR JSON field mappings. Map only to the currently approved BIR EIS schema/data dictionary and verified samples. If the exact schema is unavailable, flag the adapter mapping as blocked pending authoritative evidence.
- Keep existing issued invoice calculations and policy versions unchanged. No silent historical recalculation.
- The previously identified Example A arithmetic correction must be reflected in fixtures: ₱289.97 / 1.12 rounds to ₱258.90; VAT is ₱31.07; these reconcile to ₱289.97.

## 6. Out of scope

- UI redesign or unrelated screen/workflow changes.
- Live BIR integration or actual BIR submission enablement.
- Enabling unverified legal policies for production.
- Production deployment, production alias changes, promotion or release.
- Changes to the official BIR payload contract without authoritative schema evidence and separate approval.

## 7. Acceptance criteria

- All financial calculations use deterministic decimal arithmetic and a documented rounding rule.
- Mixed tax classifications are calculated at line level and aggregate correctly.
- SC and PWD benefits cannot both be entered on one invoice.
- No discount is deducted more than once; over-allocation and discount-over-base inputs are rejected.
- Government withholding components are calculated from configured bases/rates, and unverified settings remain disabled.
- Gross Amount Due and Total Amount Due are distinct and reconcile to all discounts and withholding components.
- Full/partial credit notes reconcile to the original invoice and cannot exceed the outstanding reversible amount.
- FX invoices retain the exchange rate and conversion result used at issuance.
- Invoice screen, summary, preview, PDF/print, reports and BIR payload adapter consume the same calculation snapshot.
- Existing issued invoices are not silently recalculated.
- Automated unit, integration, regression and reconciliation tests cover the scenarios in the CR-PROT-010 assessment, including Examples A/B/C and invalid-input cases.

## 8. Delivery and release controls

1. Implement only on `cr-prot-010-implementation`, based on the recorded baseline commit.
2. Keep all changes isolated from the production branch and production alias.
3. Run the full automated test suite and document any blocked tests or policy-dependent scenarios.
4. Create an isolated Preview for review only after implementation and tests are ready.
5. Do not merge, promote, assign the production alias or deploy to production without separate explicit user approval.
6. Preserve the current production deployment and rollback reference.

## 9. Open policy verification register

Before enabling the relevant configuration in production, obtain authoritative BIR/legal confirmation for:
- NAAC VAT treatment and eligible items
- MOV legal basis and tax treatment
- PWD eligible categories and supporting-document requirements
- government VAT withholding base and rate
- EWT rates/bases by payee and goods/services
- percentage-tax withholding for non-VAT sellers
- statutory rounding convention and per-line versus invoice-level rounding
- BIR FX conversion convention
- current BIR EIS payload schema and required invoice display
- service charges, tips and reimbursements
- promotional discount interaction with statutory benefits
- beneficiary allocation rules
- Solo Parent eligibility, documentation and discount rules
- optional 5% SC/PWD basic-necessities policy, including caps and conditions

**Approval record:** The user approved full scope, strict SC/PWD validation, and configurable-but-disabled unverified legal policies on 2 December 2026. Production release remains unapproved.

## 10. Implementation progress — Stage 1 (in progress)

- Recovered an isolated working copy of the approved implementation branch from commit `db88201d37fa83d29c4a46b3138a9982eade5312`.
- Added an initial pure calculation-engine module at `src/calculation-engine.js`, using integer-cent arithmetic and explicit half-up rounding for deterministic calculations.
- Added an initial Node test suite at `tests/calculation-engine.test.js` covering VAT-inclusive Example A, mixed tax buckets, partial SC eligible allocation, strict SC/PWD rejection, disabled unverified policy rejection, invalid quantity/discount validation and credit-note balance controls.
- Local engine tests currently pass (9 test cases).
- This is an initial engine foundation only. It is **not yet integrated** into the live invoice workflow, preview/PDF, reports or BIR payload adapter. Withholding policy calculations, complete credit-note reversal, FX policy verification, historical snapshot persistence and full output parity remain in progress. No Preview or production deployment has been created.

## Implementation progress (2026-12-02)

- Inspected the recovered frontend calculation entry points and invoice state. See `docs/CR-PROT-010-IMPLEMENTATION.md` for findings and the integration plan.
- Rebuilt the pure calculation engine using integer-cent arithmetic and line-level VAT extraction/reconciliation.
- Added tests for the three specification examples (Example A corrected to the mathematically reconciled HALF_UP result), mixed sales buckets, statutory VAT removal, withholding, non-VAT seller reporting, validation, FX, and credit-note balance checks.
- Current unit test suite: 16 tests passing. This is engine-level coverage only; the application UI/output integration and full credit-note reversal remain in progress.
