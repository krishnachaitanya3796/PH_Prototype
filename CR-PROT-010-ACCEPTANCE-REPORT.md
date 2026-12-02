# CR-PROT-010 — Phase 3G Acceptance and Exception Report

**Branch:** `cr-prot-010-implementation`  
**Execution mode:** Shadow-only  
**Production deployment:** Not performed; separate approval remains mandatory.

## Acceptance coverage

| Area | Check | Result |
|---|---|---|
| Calculation engine | Existing unit suite for tax buckets, discounts, VAT extraction, withholding, policy gates and reconciliation | Automated suite |
| Runtime integration | Existing renderer/sync hooks remain active; line tax class and allocations reach shadow engine | Automated integration test |
| Legacy regression | Existing legacy invoice totals remain unchanged by shadow calculation | Automated integration assertion |
| Save/reopen data contract | Tax class, item category, discounts, allocation ID and beneficiary identity, taxable-revenue basis and withholding survive JSON serialization round-trip | Automated contract test |
| Persistence wiring | Runtime calls existing save hook after CR-PROT-010 field changes | Static integration assertion; browser persistence not exercised |
| Beneficiary validation | Missing beneficiary name/ID type/ID number rejected | Automated acceptance test |
| Allocation boundary | Eligible allocations exceeding line gross rejected | Automated acceptance test |
| Credit note boundary | Exact remaining balance accepted; one cent over, zero and negative rejected | Automated acceptance test |
| Policy readiness | Unverified statutory/legal rules, special discount treatment, RBE treatment and Example A rounding block authority | Existing policy tests |
| Browser/UI lifecycle | Real browser save, reopen, refresh and visual interaction | Not run — browser runtime unavailable in this sandbox |

## Outstanding blockers — not accepted for authoritative use

1. Example A specification inconsistency: ₱289.97 ÷ 1.12 rounds HALF_UP to ₱258.90, while the example states ₱258.89. Requires specification-owner resolution.
2. SC/PWD eligible item-category list and legal basis must be verified and configured.
3. Special discount legal classification and treatment remain unverified.
4. Registered Business Enterprise seller treatment remains unverified/configuration-required.
5. Statutory policies default to unverified; configuration alone does not grant approval.
6. Withholding policies remain disabled unless explicitly configured; manual withholding also requires explicit enablement.

## Acceptance decision

**Technical shadow-mode checks may proceed; authoritative calculation is NOT accepted.** The policy gate must remain in place until all legal/configuration blockers are resolved and a separate approval reference is supplied. No production deployment or legacy-total cutover is authorized by this report.

## Test execution record

The Phase 3G automated checks are run with:

```bash
node tests/calculation-engine.test.js
node tests/prototype-integration.test.js
node tests/acceptance.test.js
```

Browser persistence and visual checks remain a release prerequisite and are not represented as passed.
