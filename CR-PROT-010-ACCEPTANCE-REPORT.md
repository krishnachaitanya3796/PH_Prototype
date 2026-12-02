# CR-PROT-010 â€” Phase 3G Acceptance and Exception Report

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
| Policy readiness | Unverified statutory/legal rules, special discount treat¶»§q«^