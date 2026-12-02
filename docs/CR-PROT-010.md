# CR-PROT-010 â€” End-to-End VAT-Inclusive Calculation Engine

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

1. Decimal-based¶»§q«^