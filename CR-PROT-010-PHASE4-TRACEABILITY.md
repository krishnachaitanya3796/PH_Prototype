# CR-PROT-010 — Phase 4 Specification Traceability and Release Readiness

**Reference:** Covorro BIR E-Invoicing Computation Specification v1, prepared 1 December 2026  
**Branch:** `cr-prot-010-implementation`  
**Mode:** Isolated prototype; calculation engine remains shadow-only  
**Production deployment:** Not performed and not authorized by this assessment.

## 1. Traceability assessment

| Specification requirement | Current implementation evidence | Phase 4 status |
|---|---|---|
| Decimal-safe monetary arithmetic; no binary floating-point money | Integer-cent arithmetic using `BigInt`; decimal strings parsed into cents | Implemented in engine |
| HALF_UP, line-component rounding; VAT derived as amount minus base | Integer-cent `roundDiv`; VAT is calculated as the residual after rounded base | Implemented; Example A conflict remains |
| VAT rate configurable | Policy `vatRateBps`, validated before calculation | Implemented |
| All peso inputs VAT-inclusive | Item prices are treated as VAT-inclusive; additional taxable revenue also has an explicit basis selector in prototype | Partially aligned; additional-revenue VAT-exclusive option is an extension and must be confirmed against final requirements |
| Per-line VATable / zero-rated / exempt class and VAT-registered / non-VAT seller treatment | Line classification and seller treatment feed separate sales buckets | Implemented in shadow mode |
| Statutory discount does not reduce sales buckets; discount deducted once in amount due | Separate statutory discount totals and amount-due reconciliation | Implemented in shadow mode; legal policy configuration remains blocked |
| Configurable SC, PWD, Solo Parent, NAAC, MOV and 5% categories | Policy table exists; unverified policies remain disabled or blocked by readiness gate | Configuration framework present; not legally approved |
| Regular promotion applies only to non-eligible portion | Regular discount is limited to gross less allocated eligible amounts | Implemented |
| Promotion-versus-statutory “higher of” handling | No complete user-facing comparison/warning workflow is established | Gap — needs product and policy decision |
| Beneficiary identity, positive allocation, allocation ceiling and unique portions | Engine validates beneficiary identity, positive allocations, line ceiling and globally unique portion IDs | Implemented and automated tests passed |
| Equal allocation for shared bills and manual allocation | Manual per-line allocations are captured; no complete equal-share / pro-rata allocation workflow was verified | Gap — manual allocation only |
| Invoice buckets and amount due reconciliation | Engine calculates sales buckets, VAT, discounts, other charges, gross due and net due; internal reconciliation checks execute | Core reconciliation implemented; full A1–A13 assertion suite is not yet complete |
| Government sales reporting bucket | `govVatableSales` and `govVatAmount` are populated for government customers | Engine field present; UI/report consumption not verified |
| EWT, VAT withholding and percentage withholding | Rate/manual policy-gated withholding calculations; defaults disabled; total cannot exceed gross due | Engine present; legal base/rate selection and government-only conditions require approved configuration |
| PHP / foreign-currency conversion component by component | PHP output currently includes gross due, net due and major sales buckets | Partial — not every line, discount, withholding and adjustment component is converted; PHP VAT is not yet consistently derived from converted gross less converted base |
| Credit note references and reversal | Helper limits credit to remaining original gross and proportionally allocates component amounts | Partial — it does not rerun the full calculation engine and does not enforce original invoice reference or correction fields (`CorrYN`, `CorrectionCd`, `PrevUniqueId`) |
| E-invoice payload mapping | Engine returns line, beneficiary and total calculation data | Calculation output exists; official EIS payload field mapping is not implemented in this prototype stage |
| Max document component value | No explicit specification-limit assertion was verified | Gap — add maximum-value validation |
| Screens 2, 3 and 4 consume the same calculation object | Shadow result is integrated with existing workflow summary; reference equality/hash across all three screens is not verified | Gap — UI lifecycle acceptance required |
| A1–A13 assertions after every recalculation | Several reconciliation and non-negative checks exist in engine; all thirteen assertions are not implemented as a complete suite | Partial — full assertion suite required |

## 2. Worked examples

| Example | Specification expectation | Current automated result | Assessment |
|---|---|---|---|
| A — VAT-inclusive regular discount | Base stated as ₱258.89; VAT ₱31.08 | HALF_UP base ₱258.90; residual VAT ₱31.07; gross remains ₱289.97 | Specification inconsistency; no silent override |
| B — mixed VATable, zero-rated, exempt and SC | VATable ₱4,205.36; VAT ₱504.64; zero-rated ₱5,000; exempt ₱2,000; SC ₱200; gross due ₱11,510 | Existing engine test asserts these exact totals | Passed |
| C — government service and withholding | Gross ₱56,000; EWT ₱1,000; VAT withholding ₱2,500; net due ₱52,500 | Existing engine test exercises government withholding | Passed under the test's configured rates and bases; policy is not legally approved |

### Example A calculation conflict

The stated arithmetic is internally inconsistent. ₱289.97 / 1.12 = 258.901785…; HALF_UP to two decimals is ₱258.90, not ₱258.89. If base is ₱258.90, residual VAT is ₱31.07. The specification's ₱258.89 + ₱31.08 still sums to ₱289.97 but is not the stated HALF_UP result. The implementation retains deterministic HALF_UP and blocks authoritative readiness until the specification owner resolves this.

## 3. Release blockers

1. Obtain written resolution for Example A rounding and update the expected result/policy version.
2. Verify statutory legal basis and configure eligible categories, beneficiary fields and category-specific discount treatments. Current source specification itself identifies secondary-source evidence and [K]/[A] assumptions requiring tax-counsel/BIR confirmation.
3. Resolve special-discount treatment and Registered Business Enterprise seller treatment.
4. Confirm government VAT withholding base, EWT base/rate selection, non-VAT percentage withholding, and service charge / tip / reimbursement treatment.
5. Complete component-by-component PHP conversion, including line values, each discount, withholding and additional charges, with VAT derived from converted VATable gross less converted base.
6. Complete credit-note full-engine recalculation and original-invoice/correction-field validation.
7. Implement equal allocation and pro-rata distribution with last-line remainder handling if this workflow is required in the prototype.
8. Add the complete A1–A13 assertion suite, document maximum-value validation and promo-versus-statutory comparison rules.
9. Complete browser-based UI testing for Screens 2/3/4, including persistence, refresh/reopen, calculation-object consistency and visual errors. No browser executable or Playwright/Puppeteer package is available in the current project sandbox, so this was not run and is not claimed as passed.
10. Map approved calculation outputs to the official BIR EIS data dictionary only after the authoritative field schema is supplied/confirmed.

## 4. Phase 4 conclusion

**Not release-ready for authoritative calculations.** The prototype demonstrates a useful shadow calculation engine and passes the existing automated calculation, integration and acceptance suites. The remaining gaps above are material specification or acceptance requirements, not cosmetic issues. Keep the policy gate, keep legacy totals unchanged, and do not deploy to production until the blockers are resolved and separate production approval is obtained.

## 5. Reproduction commands

```bash
node tests/calculation-engine.test.js
node tests/prototype-integration.test.js
node tests/acceptance.test.js
node --check src/calculation-engine.js
git diff --check
```

## Phase 5A implementation update — executable reconciliation and component ceiling

Implemented in the isolated `cr-prot-010-implementation` branch:
- Added runtime reconciliation checks to every calculation result for line due identity (A1/A6/A13), invoice due reconciliation (A3), bucket-form and net-of-VAT reconciliation (A4/A5), and withholding/net amount reconciliation (A11).
- Existing engine validations reject over-allocation, duplicate portion IDs, SC/PWD overlap, negative outputs and withholding above gross due; successful calculation records these validation gates as passed (A8-A10).
- Added a recursive document-output component limit check after aggregation, not only on input parsing. Components above ₱999,999,999,999.99 are rejected.
- Each calculation result now carries an `assertions` summary. A12 remains a prototype/UI acceptance concern and is explicitly identified as such; no browser test is claimed.
- Added tests for assertion presence and aggregate component-limit rejection.

Verification: calculation-engine, prototype-integration and acceptance test suites pass; JavaScript syntax and `git diff --check` pass. The full A1-A13 set is not yet complete: A2/A7 VAT-rate tolerance checks and A12 browser lifecycle/reference-equality verification remain outstanding, and the FX component conversion, credit-note full-engine recalculation, equal/pro-rata allocation and remaining Phase 4 gaps are still open. This update does not change `SHADOW_ONLY`, the closed authoritative approval gate, or the no-production-deployment restriction.

## Phase 5B implementation update — component-by-component PHP conversion

Implemented in the isolated implementation branch:
- PHP output now includes converted line components (unit price, gross, regular/special discounts, taxable base, VAT, zero-rated/exempt sales, statutory allocations and discounts, line due), all invoice sales buckets, invoice-level discounts, other taxable revenue, non-taxable charges, withholding bases/amounts, gross due and net due.
- Each monetary component is converted independently using integer-cent HALF_UP rounding and the explicit FX rate (PHP per one unit of invoice currency). Source-currency values remain unchanged alongside the PHP projection.
- VAT is derived as converted VAT-inclusive taxable gross less converted VAT-exclusive base for line, invoice bucket and other-taxable-revenue projections, avoiding a one-cent drift from separately rounding VAT and base.
- PHP net amount due is derived from converted gross amount due less converted withholding, so the PHP withholding reconciliation is exact.
- PHP reconciliation now exposes line due, other taxable gross, non-taxable charges, component gross total and any component rounding difference. It does not silently force a difference to zero.
- Added an FX regression scenario covering discounts, line tax, VAT buckets, additional taxable revenue, non-taxable charges and gross/net reconciliation.

Verification: calculation-engine, prototype-integration and acceptance suites pass; syntax and whitespace checks pass. This remains a calculation projection in shadow mode. FX rates must be explicitly supplied; the engine does not source or infer market rates. Component rounding can produce a disclosed residual between converted aggregate gross and the sum of independently converted components. Remaining Phase 4 gaps (including full credit-note recalculation, pro-rata allocations and browser lifecycle acceptance) remain open.


## Phase 5C — credit-note snapshot reversal controls

Added optional strict validation for original invoice ID, CorrYN, CorrectionCd and PrevUniqueId. Credit-note output retains original invoice and policy references, and includes proportional line-component and beneficiary-allocation reversals while retaining tax classifications. Added optional cumulative per-component limits using alreadyCreditedComponents. Acceptance tests cover strict reference matching, line reversals and component over-credit rejection.

**Limitation:** this is labelled PROPORTIONAL_ORIGINAL_SNAPSHOT_REVERSAL, not a fresh full-engine recalculation. Full recalculation requires an approved credit-note input contract covering returned quantities, line selection and correction semantics. Strict references require strictReferences:true; component-level cumulative limits require alreadyCreditedComponents. Legacy aggregate invoice balance checks remain active.

Calculation, prototype-integration and acceptance suites pass; syntax and diff checks pass. Browser testing was not performed. Shadow mode and the authoritative approval gate remain unchanged.


## Phase 5D — equal and pro-rata beneficiary allocation

Added a reusable integer-cent beneficiary allocation helper supporting EQUAL and PRO_RATA modes. Equal allocation divides the eligible gross amount evenly; pro-rata allocation uses positive decimal weights. Both modes use floor allocation for all but the final beneficiary, who receives the deterministic remaining-cent balance. Every beneficiary must provide category, name, ID type, ID number and a portionId. Allocation plans can now be supplied on an invoice line and are passed through the existing line-gross ceiling, strict beneficiary validation and invoice-wide portionId uniqueness checks.

Acceptance coverage verifies equal splits, weighted splits, deterministic last-beneficiary remainder, exact cent reconciliation, missing beneficiary identity, duplicate portion IDs, zero-cent shares and the line gross ceiling. All calculation-engine, prototype-integration and acceptance tests pass; JavaScript syntax and git diff checks pass.

**Scope note:** this provides a calculation mechanism only. It does not assert that equal or pro-rata sharing is legally required for any beneficiary category; the selected mode and weights must come from approved business/legal policy. Existing policy readiness and shadow-only controls remain in force.


## Phase 5E — promotional versus statutory discount comparison (shadow utility)

- Added a deterministic integer-cent comparison helper supporting configurable `HIGHER_OF`, `PROMOTION_ONLY`, and `STATUTORY_ONLY` rules. It reports both candidate amounts, the selected candidate, applied amount, and the amount of double deduction avoided.
- The helper rejects negative values and refuses unknown/unconfirmed rules. It does not silently change the existing invoice calculation or treat a comparison rule as legally approved.
- Added `policyControls.promotionStatutoryComparison`, defaulting to `legalVerified:false` and `rule:'UNCONFIRMED'`. A calculation input requesting comparison remains policy-blocked until an approved rule and legal verification are explicitly configured.
- Tests cover promotion lower/higher/equal, zero amounts, explicit single-source modes, negative amounts, unknown rules, and policy readiness.
- Limitation: comparison is a reusable shadow calculation primitive, not yet wired to replace line-level discounts in the invoice total. The specification/policy owner must confirm eligible scope and the legally applicable comparison rule before that integration. Existing discount treatment and shadow totals remain unchanged.


## Phase 5F — full-engine credit-note recalculation API

- Added `recalculateCreditNote`, which requires an explicit credit-note recalculation input containing the actual credit lines. It runs those lines through the same calculation engine rather than proportionally scaling the original invoice snapshot.
- The original invoice policy snapshot is locked and reused; caller-supplied policy overrides are not accepted. Currency, seller type and government-customer context are inherited from the original snapshot where available.
- The recalculated gross amount must exactly equal the requested credit amount. The result exposes the full positive calculation for audit plus signed negative reversal components and retains the original invoice/correction references.
- Strict original invoice ID, correction indicator, correction code and previous unique ID validation is reused. Cumulative original invoice gross balance remains enforced by the existing credit-note guard.
- Tests cover VAT-exclusive base/VAT recalculation, exact amount matching, negative signed reversals, policy snapshot locking, missing input, amount mismatch and invalid previous unique ID.
- Limitation: caller must provide a validated credit-note line payload reflecting returned/corrected quantities and amounts. This API does not infer returned quantities from the original invoice, nor yet reconcile per-original-line cumulative credits across multiple credit notes. Browser/UI integration remains unverified.


## Phase 5G — original-line cumulative credit controls

- Calculation results now preserve stable `lineId` values from invoice inputs (including PHP-converted line outputs).
- Full credit-note recalculation requires every credit line to identify its source with `originalLineId`; each source ID must exist exactly once on the original invoice.
- The caller supplies the cumulative prior credited amount per original line through `alreadyCreditedLines`. Current credit amounts are aggregated per source line and checked against original `lineDue`; over-crediting a line is rejected even when the invoice-level balance would still permit the credit.
- Result includes `lineCreditSummary` with original amount, prior credits, current credit and remaining amount. It flags line-level cumulative enforcement in the validation summary.
- Tests cover valid partial credit, remaining balance, line over-credit despite invoice headroom, missing/unknown source line references and preserved stable IDs.
- Limitation: `alreadyCreditedLines` is caller-supplied state; the prototype does not yet maintain a durable credit-note ledger or prevent concurrent submissions from racing. Production use requires transactional persistence/locking and audit of all issued credit notes.

## Phase 5H — transactional credit-note ledger contract

- Added `src/credit-note-ledger.js`, a ledger service that registers an immutable original-invoice snapshot and issues credit notes inside a store-provided serializable transaction keyed by original invoice ID.
- Each successful issue atomically updates invoice cumulative credited amount, original-line cumulative credited amounts, issued credit-note records and an idempotency index. A repeated identical `creditNoteId` request returns the recorded result; reusing that ID with a different request is rejected.
- Concurrent requests for the same invoice must be serialized by the store adapter. The service recalculates against the locked original policy snapshot and current committed credit totals, enforcing both invoice-level and line-level ceilings before persisting.
- Credit-note line tax classification is checked against the original source line; caller cannot change the source line tax treatment. Seller treatment is also checked when supplied by the original snapshot.
- Tests use a serialized in-memory transactional adapter to exercise competing requests, idempotent replay, duplicate registration, changed-request rejection and tax-class alteration rejection.
- Critical deployment limitation: this repository has no production database/backend. The included in-memory adapter is test-only; it is not durable across restarts or processes. Before operational use, implement a database adapter with a real transaction/row lock or serializable isolation, unique constraints on `(invoice_id, credit_note_id)`, immutable audit storage, and retry-safe commit semantics. Do not connect localStorage or a non-transactional browser store to this API as a substitute.

## Phase 5I — expanded executable A1–A13 calculation assertions

- Added A2 VAT-rate tolerance assertion: each registered VATable line's derived VAT must be within one cent of the configured VAT-exclusive base × configured rate, using the engine's integer-cent rounding.
- Added A6 line-to-invoice bucket reconciliation for VATable base/VAT, zero-rated, VAT-exempt and percentage-tax sales, including separately configured other-taxable-revenue contributions.
- Added A7 VAT-inclusive sales identity: line gross after regular/special discounts plus other taxable gross must equal the invoice `totalSalesInc` bucket.
- The engine now executes 12 calculation-level assertions (A1–A11 excluding A12, plus A13). A8–A10 remain guarded by upstream validation gates and are not independent browser/UI assertions.
- Added mixed VATable, zero-rated and VAT-exempt regression coverage. Existing example and consolidated invoice tests also exercise the expanded assertions.
- A12 remains a separate UI lifecycle acceptance requirement: the same calculation object must be consumed consistently by the relevant screens and survive save/refresh/reopen. This sandbox still has no browser runtime, so A12 browser verification is not claimed complete.

## Phase 5J — PostgreSQL transactional store adapter

- Added `src/postgres-credit-note-store.js`, a PostgreSQL `Pool` adapter implementing the ledger service's `transaction/get/put` contract.
- Each invoice transaction uses `BEGIN ISOLATION LEVEL SERIALIZABLE`, locks an existing invoice ledger row with `SELECT ... FOR UPDATE`, persists the updated ledger record and issuance identities in the same transaction, then commits. Failures roll back and release the connection.
- PostgreSQL serialization error `40001` is surfaced as a retryable whole-request conflict; the adapter does not silently retry business operations.
- Added SHA-256 request fingerprints and a separate unique `(invoice_id, credit_note_id)` issuance table. Repeated issuance IDs are checked against the stored fingerprint; mismatches abort the transaction.
- Added migration `db/migrations/001_credit_note_ledger.sql` and mock-Pool tests for transaction isolation, row locking, issuance audit insertion, read-only transactions, rollback and serialization-conflict signalling.
- Verification is limited to mocked PostgreSQL protocol tests. No live PostgreSQL instance or `pg` package is connected in this prototype; migration execution, actual concurrent database tests, backup/restore, retention and operational monitoring remain unverified. Do not configure credentials or connect this adapter to production without separate approval and DBA review.
