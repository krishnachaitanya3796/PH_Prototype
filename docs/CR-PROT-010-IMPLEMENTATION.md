# CR-PROT-010 implementation notes

## Phase 1 — inspection findings

- The recovered prototype is a single-page frontend application. Its current calculation entry point is `window.covorroBirCalculate(input)` and `window.p3calc()` mutates the invoice totals from that result.
- The legacy calculator uses JavaScript `Number` arithmetic, derives VAT from a whole-invoice tax class, changes the invoice tax class when an SC/PWD discount exists, and does not allocate the eligible purchase portion separately.
- The invoice state stores item `qty`, `price`, `regular`, and `special`; seller type; invoice-level VAT type; invoice totals; currency/rate; SC/PWD discount amounts; beneficiary counts; and one generic beneficiary record.
- The current discount form does not capture eligible purchase amounts by beneficiary, line-level item eligibility, or multiple beneficiary-to-line allocations. A discount amount and a headcount are not sufficient to derive a statutory discount safely.
- The current totals screen exposes editable VAT and sales bucket fields as well as withholding amount fields. These must become calculated outputs or configured inputs, not independent competing calculations.
- Existing credit memo selection copies original invoice data into a new document. It does not yet reverse frozen calculation components or validate cumulative credited components against the original snapshot.
- The current currency fields store a currency, rate, and currency amount. The conversion convention is still unverified and must not be represented as a legal BIR rule.
- No verified official BIR EIS payload mapping was identified in the inspected frontend. No new BIR field names will be invented.

## Phase 2 — implementation plan

1. Keep the existing navigation, step sequence, layout, CSS, branding, invoice creation flow, reports, preview, and print/PDF workflow.
2. Replace the legacy `Number`-based calculator with the tested integer-cent engine and a compatibility adapter for the existing invoice state.
3. Add only the minimum calculation inputs that are genuinely missing: eligible amount(s) and item/beneficiary allocation references, plus the seller/tax classification details needed to distinguish VAT-registered and non-VAT sales. Keep calculated discount amounts, VAT, sales buckets, gross due, withholding totals, and final due read-only.
4. Add policy configuration with unverified statutory/withholding rules disabled by default. Preserve strict SC/PWD rejection.
5. Persist the complete calculation result and policy snapshot when an invoice is issued. Do not silently recalculate historical issued invoices.
6. Make invoice summary, review, preview, print/PDF, reports, and any existing payload builder consume the same stored calculation result. Preserve unknown/unsupported payload fields unchanged; map no new BIR fields without the official dictionary.
7. Implement credit notes against original issuance snapshots, using original policy and component balances, and validate both the overall remaining balance and component limits.
8. Test the legacy workflow and all calculation examples before creating a Preview deployment. Production promotion remains separately gated.

## Engine status

- `src/calculation-engine.js` is a pure integer-cent engine. It exposes a calculation result with line-level values, sales buckets, separate statutory discount fields, withholding, gross/final amount due, PHP conversion values, and a policy snapshot.
- Unverified policies are disabled by default (Solo Parent, NAAC, MOV, 5% SC/PWD, all withholding). SC/PWD are enabled in the development policy but must still be checked against the configured eligible purchase amount and beneficiary details.
- The engine rejects SC+PWD on the same invoice, missing beneficiary identification, invalid amounts, unsupported tax classes, unconfigured policies, allocations beyond line gross, and withholding beyond gross due.
- The engine currently requires distinct `portionId` values when a line has multiple allocations. This is an allocation audit marker; the UI/data model still needs to supply the allocation records and the full overlap rules must be tested against real allocation cases.
- Credit-note component reversal and full issuance snapshot integration are not complete yet.

## Test status

Run:

```bash
node --check src/calculation-engine.js
node tests/calculation-engine.test.js
```

The current suite currently covers the corrected arithmetic for Example A, Example B, Example C, SC VAT removal, strict SC/PWD exclusion, disabled unverified policies, non-VAT sales classification, invalid values, allocation checks, FX conversion, and partial-credit balance checks.

## Release gate

This branch is development-only. No Preview deployment, production deployment, alias change, merge to the production branch, or live BIR integration is authorized by this CR without separate approval. Legal/policy items in section 12 of the computation specification remain unverified until checked against primary BIR materials or tax counsel.

## Phase 2 — calculation-engine regression hardening

- Corrected the EWT default base to subtract the total statutory discount exactly once: `vatableSales + zeroRatedSales + vatExemptSales - totalStatutoryDiscount`. Withholding remains downstream of sales, VAT and discount calculation.
- Allocation portion identifiers are now checked across the entire invoice, not only within an individual line. Reusing one portion identifier on different lines is rejected.
- Added regression coverage for EWT after an SC VAT-exempt allocation, cross-line allocation overlap, non-taxable charges outside sales buckets, and mixed tax-class aggregation.
- Automated engine suite: 20 passing tests.

### Specification arithmetic clarification — Example A

The worked example in section 11 states `round2(289.97 / 1.12) = 258.89`, but the formula and configured HALF_UP rule produce `258.90`. Therefore, the formula-based engine result is VAT-exclusive base `258.90` and VAT `31.07` (`289.97 - 258.90`). The example's stated `258.89` / `31.08` pair still reconciles to the gross, but does not follow the specified division-and-rounding formula. This is a specification inconsistency, not an engine arithmetic defect. Current tests follow the stated formula and difference-derived VAT rule; the policy should be explicitly confirmed before production.

## Phase 3 — existing-prototype integration assessment

The recovered application is not yet wired to the new calculation engine. The current invoice wizard still contains legacy `p3calc()` logic using JavaScript `Number` arithmetic. Its current data-entry workflow does not yet capture the calculation inputs required by the specification:

- tax classification per invoice line;
- eligible purchase amount / beneficiary allocation per line, with auditable beneficiary identity;
- distinct statutory discount allocations rather than manually entered discount totals;
- withholding rates and configured bases rather than only manual withholding amounts.

The invoice summary, preview, PDF/report and BIR payload therefore cannot yet be certified as reading one shared engine result. Do not replace the legacy workflow with a partial adapter that guesses these missing values. The next integration change must add the minimum required fields to the existing screens, preserve the current layout, and route every downstream representation through one immutable calculation result. Until then, the engine is independently tested but not end-to-end integrated.

## Phase 3 — initial prototype workflow integration (shadow mode)

- Loaded the standalone integer-cent engine into the existing prototype through the existing bootstrap; no change to production deployment configuration.
- Added an item-level Tax Classification selector to the existing Item Details table: VATable, Zero-Rated and VAT Exempt. Existing items without a saved classification default to VATable; the selected value is stored on the invoice line and follows the existing item-change/persistence workflow.
- Connected the existing invoice renderer and summary lifecycle to a parallel engine calculation. The result is displayed as a diagnostic shadow on the Total Amount Details step; it does not replace or mutate legacy invoice totals.
- Shadow scope is deliberately limited to line quantity, VAT-inclusive unit price, tax classification and regular line discount. Special discounts, SC/PWD beneficiary allocations, other revenue/charges, withholding and downstream BIR payload/PDF/report outputs remain outside this shadow calculation and are explicitly disclosed in the UI.
- Registered Business Enterprise seller tax treatment is not guessed; the shadow reports that a confirmed seller configuration is required.
- Added integration contract tests proving the engine is loaded, existing render/sync hooks remain active, all three tax classes reach the engine, legacy totals remain unchanged, and unconfirmed RBE treatment is rejected.
- Validation: 20 calculation-engine tests and 5 prototype integration assertions pass. JavaScript syntax checks and `git diff --check` pass.

### Remaining before authoritative calculation cutover

Capture line-level statutory eligibility and beneficiary identifiers; implement strict SC/PWD validation in the UI; clarify regular vs special discount treatment; capture withholding type/rate/base; map other taxable and non-taxable charges; then compare one canonical engine result across invoice summary, preview, PDF, reports and BIR payload. The shadow is not yet authoritative and must not be used to issue invoices.

## Phase 3B — statutory discount capture (shadow mode)

- Added a collapsible statutory-allocation panel to each invoice item row, retaining the existing item table and workflow.
- Each line can record an item category and multiple separate beneficiary allocations. Each allocation captures SC/PWD category, VAT-inclusive eligible gross amount, beneficiary name, ID type and ID number; allocations can be added or removed independently.
- Each allocation receives a persisted unique portion identifier for auditability. The calculation engine receives each allocation separately, rather than a manually entered aggregate discount.
- The engine applies strict invoice-level SC/PWD mutual exclusion, validates beneficiary identity, rejects zero/negative or over-allocated eligible amounts, and applies the approved configured SC/PWD calculation policy. The integration test confirms attributable VAT removal and the 20% discount on the sample ₱112 VAT-inclusive eligible amount (₱12 VAT removed, ₱100 VAT-exempt base, ₱20 statutory discount).
- The parallel result now reports VAT removed for eligible exemptions and SC/PWD discount totals. It continues to leave legacy invoice totals unchanged.
- Item category is captured for eligibility review, but no statutory eligible-category whitelist has been confirmed/configured in this stage. The UI explicitly warns that category capture is not proof of legal eligibility. This must be resolved in the approved policy configuration before authoritative cutover.
- Validation: 20 calculation-engine tests and 9 prototype integration assertions pass; JavaScript syntax checks and `git diff --check` pass.

### Remaining before authoritative calculation cutover

The special-discount field is still not connected to the engine. Withholding rates/bases, other taxable and non-taxable charges, and a shared authoritative result across invoice summary, preview, PDF, reports and BIR payload are also outstanding. The statutory panel and calculation result remain diagnostic only; do not issue invoices using the shadow result.
